"""Build the paid parish reports: one PDF per parish and language -> data/reports/<version>/ (gitignored).

    uv run python scripts/build_reports.py                    # every mainland parish (3,049 x EN/PT)
    uv run python scripts/build_reports.py --only 050520,160209
    uv run python scripts/build_reports.py --limit 20 --jobs 4
    make reports ONLY=050520 LIMIT=20 JOBS=4                  # the same through make

Phase 0 (docs/reports/paid-report-phase0.md): nothing here uploads, publishes or deploys. The PDFs
must never be copied into web/public/ or web/data/ (they would be served for free); they go to a
private R2 bucket by hand, under reports/<version>/<lang>/<dicofre>.pdf.

Per parish (in worker processes, each with its own CAOP copy, raster handle and Typst compiler):
  1. the exact wildfire hazard shares over the full-resolution CAOP polygon (hazard_shares.py);
  2. the static map, drawn from CAOP alone with matplotlib (no basemap tiles: OpenFreeMap's terms
     forbid automated bulk collection), maps/<dicofre>.png;
  3. the typed model (report_model.py), then one localized view per language (`view`), rendered
     by Typst from scripts/reports/report.typ with the vendored Noto Sans (OFL).
Outputs: <lang>/<dicofre>.pdf, maps/<dicofre>.png and manifest.json (every file's size and SHA-256,
the report version, the data dates, the hazard shares and the timing). The PDFs are reproducible:
the same inputs and REPORT_DATE give the same bytes.
"""

from __future__ import annotations

import argparse
import atexit
import datetime as dt
import hashlib
import io
import json
import math
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import landcheck_config  # noqa: E402
import report_model as rm  # noqa: E402
from report_text import CHECKLIST, LANGS, MISSING, T  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
CAOP_GPKG = ROOT / "data/external/CAOP_Continente_2025-gpkg/Continente_CAOP2025.gpkg"
PARISHES = ROOT / "data/processed/parishes_all.geojson"
OUT_ROOT = ROOT / "data/reports"
TEMPLATE = ROOT / "scripts/reports/report.typ"
FONTS = ROOT / "scripts/reports/fonts"

PNCT = "#0f8a7e"  # web/src/theme.ts light palette
OTHER = "#64748b"
DISPUTED = "#a16207"
NBSP = " "
MINUS = "−"
MONTHS_PT = ("janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro")


# ---------------------------------------------------------------------------------------------
# Formatting (as the site's Intl formatters: "1,234.5" / "1 234,5", grouping always)
# ---------------------------------------------------------------------------------------------


def fmt_num(v: float, digits: int, lang: str) -> str:
    s = f"{abs(v):,.{digits}f}"
    if lang == "pt":
        s = s.replace(",", NBSP).replace(".", ",")
    return (MINUS if v < 0 and round(abs(v), digits) != 0 else "") + s


def fmt_pct(v: float, lang: str, signed: bool = False) -> str:
    if 0 < v < 0.05:
        return f"<{fmt_num(0.1, 1, lang)}%"
    s = fmt_num(v, 0 if round(v, 1).is_integer() else 1, lang) + "%"
    return ("+" + s) if signed and v > 0 else s


def fmt_date(iso: str, lang: str) -> str:
    if len(iso) == 4:
        return iso
    d = dt.date.fromisoformat(iso)
    return f"{d.day} de {MONTHS_PT[d.month - 1]} de {d.year}" if lang == "pt" else f"{d.day} {d.strftime('%B')} {d.year}"


def fmt_duration(seconds: int, lang: str) -> str:
    if seconds < 60:
        return "<1 min"
    m = round(seconds / 60)
    return f"{m // 60} h {m % 60} min" if m >= 60 else f"{m} min"


def fmt_km(metres: int, lang: str) -> str:
    km = metres / 1000
    return f"{fmt_num(km, 1 if km < 10 else 0, lang)} km"


def fmt_eur(v: float, lang: str, digits: int = 0) -> str:
    return f"{fmt_num(v, digits, lang)} €" if lang == "pt" else f"€{fmt_num(v, digits, lang)}"


# ---------------------------------------------------------------------------------------------
# View: the model in one language, every string resolved
# ---------------------------------------------------------------------------------------------


def missing(code: str, lang: str) -> str:
    return MISSING[code][lang]


def show(f: rm.Field, lang: str, fmt=str) -> str:
    """A field's text: the formatted value, or "—" with the reason."""
    return fmt(f.value) if f.missing is None else f"— ({missing(f.missing, lang)})"


def stat_text(s: rm.Stat, lang: str) -> str:
    t = T[lang]["unit"]
    if s.value.missing:
        return show(s.value, lang)
    v = s.value.value
    return {
        "population": lambda: f"{fmt_num(v, 0, lang)} {t['people']}",
        "census_change": lambda: fmt_pct(v, lang, signed=True),
        "density": lambda: f"{fmt_num(v, 1, lang)} {t['per_km2']}",
        "ageing_index": lambda: fmt_num(v, 1, lang),
        "sale_price_m2": lambda: fmt_eur(v, lang),
        "income_per_taxpayer": lambda: fmt_eur(v, lang),
        "monthly_earnings": lambda: fmt_eur(v, lang),
    }[s.key]()


def attribution(r: rm.Report, inp_hazard: dict, lang: str) -> list[str]:
    hz = inp_hazard
    title = hz["title"][lang]
    if lang == "pt":
        return [
            "Limites: CAOP 2025 © DGT, Direção-Geral do Território (CC BY 4.0). Informação geográfica cedida pela Direção-Geral do Território.",
            f"Perigosidade de incêndio rural: ICNF, {title}, {hz['download_url']}, {hz['fetched']}.",
            "Rede Natura 2000: © Agência Europeia do Ambiente (EEA), CC BY 4.0.",
            "Serviços e distâncias por estrada: © contribuidores do OpenStreetMap; dados disponíveis sob a Open Database License (ODbL 1.0), https://www.openstreetmap.org/copyright.",
            "Urgências do SNS: SNS (ACSS/DE-SNS), CC BY 4.0.",
            "Estatísticas do concelho: INE, Instituto Nacional de Estatística, CC BY 4.0.",
            "Tipo de letra: Noto Sans (SIL Open Font License 1.1).",
        ]
    return [
        "Boundaries: CAOP 2025 © DGT, Direção-Geral do Território (CC BY 4.0). Informação geográfica cedida pela Direção-Geral do Território.",
        f"Wildfire hazard: ICNF, {hz['title']['pt']}, {hz['download_url']}, {hz['fetched']}.",
        "Natura 2000: © European Environment Agency (EEA), CC BY 4.0.",
        "Services and road distances: © OpenStreetMap contributors; data available under the Open Database License (ODbL 1.0), https://www.openstreetmap.org/copyright.",
        "SNS emergency services: SNS (ACSS/DE-SNS), CC BY 4.0.",
        "Concelho statistics: INE, Instituto Nacional de Estatística, CC BY 4.0.",
        "Typeface: Noto Sans (SIL Open Font License 1.1).",
    ]


def view(r: rm.Report, lang: str, map_path: str, hazard_meta: dict) -> dict:
    t = T[lang]
    s = r.summary
    word = t["status_word"]
    classes = hazard_meta["classes"]

    hazard_rows = None
    if r.land.hazard.missing is None:
        pct = r.land.hazard.value
        hazard_rows = [{"label": c[lang], "color": c["color"], "pct": round(pct[str(c["value"])], 2), "text": fmt_pct(pct[str(c["value"])], lang)} for c in classes]
        hazard_rows.append({"label": t["hazard_none"], "color": "#ffffff", "pct": round(pct["none"], 2), "text": fmt_pct(pct["none"], lang)})

    services_rows = []
    for row in r.services.rows:
        name = show(row.facility, lang, lambda n: n or f"{t['unnamed']} ({t['category'][row.category].lower()})")
        services_rows.append({
            "label": t["category"][row.category],
            "name": name,
            "where": row.concelho.value if row.concelho.missing is None and row.facility.missing is None else "",
            "drive": show(row.seconds, lang, lambda v: fmt_duration(v, lang)) if row.seconds.missing is None else "—",
            "road": show(row.metres, lang, lambda v: fmt_km(v, lang)) if row.metres.missing is None else "—",
        })

    b = r.before
    contacts = [
        {"label": t["c_website"], "value": show(b.website, lang), "url": b.website.value},
        {"label": t["c_email"], "value": show(b.email, lang), "url": f"mailto:{b.email.value}" if b.email.value else None},
        {"label": t["c_phone"], "value": show(b.phone, lang), "url": None},
        {"label": t["c_urbanism"], "value": show(b.urbanism_url, lang), "url": b.urbanism_url.value},
        {"label": t["c_pdm"], "value": show(b.pdm_url, lang), "url": b.pdm_url.value},
    ]
    links = None
    if b.links.missing is None:
        links = [{"label": t["link_kind"][l.kind], "url": l.url, "open": t["open_link"], "note": t["link_approx"] if l.approx else None} for l in b.links.value]

    origin = r.services.origin
    return {
        "lang": lang,
        "title": t["title"],
        "kicker": t["kicker"],
        "freguesia": s.freguesia,
        "subtitle": f"{s.concelho} · {s.distrito} · DICOFRE {s.dicofre}",
        "cover_note": t["cover_note"],
        "s_summary": t["s_summary"],
        "facts": [
            [t["f_concelho"], s.concelho],
            [t["f_distrito"], s.distrito],
            [t["f_dicofre"], s.dicofre],
            [t["f_area"], show(s.area_ha, lang, lambda ha: f"{fmt_num(ha / 100, 1 if ha < 10000 else 0, lang)} km²")],
        ],
        "status": {
            "heading": t["status_heading"],
            "kind": s.status,
            "label": t["status"][s.status],
            "result": t["status_result"][s.status],
            "legal_line": t["status_legal"].format(date=fmt_date(s.status_checked, lang)),
            "disputed_note": t["disputed_note"].format(legal=word[s.legal_status], iefp=word[s.iefp_status]) if s.status == "disputed" else None,
            "sources_label": t["disputed_sources"],
            "sources": [{"label": getattr(x.label, lang), "url": x.url} for x in s.disputed_sources],
        },
        "map": {"path": map_path, "caption": t["map_caption"], "credit": t["map_credit"]},
        "s_land": t["s_land"],
        "land": {
            "hazard": {
                "heading": t["hazard_heading"],
                "lead": t["hazard_lead"],
                "rows": hazard_rows,
                "missing": missing(r.land.hazard.missing, lang) if r.land.hazard.missing else None,
                "class_word": t["hazard_class"],
                "share_word": t["share"],
                "note": t["hazard_note"],
                "none_note": t["hazard_none_note"],
            },
            "natura": {
                "heading": t["natura_heading"],
                "share_label": t["natura_share"],
                "share": show(r.land.natura_pct, lang, lambda v: fmt_pct(v, lang)),
                "sites_label": t["natura_sites"],
                "sites": " · ".join(r.land.natura_sites) or t["natura_none"],
            },
            "not_included_heading": t["not_included_heading"],
            "rnap": t["rnap_not_included"],
            "not_covered_heading": t["not_covered_heading"],
            "not_covered": [{"label": t["blocked"][k], "reason": t["blocked_reason"][k]} for k in r.land.not_covered],
        },
        "s_services": t["s_services"],
        "services": {
            "from": t["services_from"].format(place=origin.value) if origin.missing is None else t["services_from_centre"],
            "method": t["services_method"],
            "header": [t["service"], t["nearest"], t["drive"], t["road"]],
            "rows": services_rows,
            "note": t["emergency_note"],
        },
        "s_concelho": t["s_concelho"],
        "concelho": {
            "lead": t["concelho_lead"].format(name=r.concelho.name),
            "header": [t["indicator"], t["value"], t["year"], t["source"]],
            "rows": [{"label": t["stat"][x.key], "value": stat_text(x, lang), "year": x.period, "source": x.source, "url": x.url} for x in r.concelho.stats],
        },
        "s_before": t["s_before"],
        "before": {
            "camara": t["camara"],
            "contacts": contacts,
            "pdm_status": show(b.pdm_status, lang, lambda v: t["pdm_status"][v]),
            "as_of": t["contacts_as_of"].format(date=fmt_date(b.contacts_as_of.value, lang)) if b.contacts_as_of.missing is None else show(b.contacts_as_of, lang),
            "snit": {"label": t["snit"], "url": b.snit_url},
            "links": {"heading": t["links_heading"], "lead": t["links_lead"], "items": links, "missing": missing(b.links.missing, lang) if b.links.missing else None},
            "checklist": {"heading": t["checklist_heading"], "lead": t["checklist_lead"], "groups": [{"title": g, "items": q} for g, q in CHECKLIST[lang]]},
        },
        "s_sources": t["s_sources"],
        "sources": {
            "header": [t["src_data"], t["src_edition"], t["src_licence"]],
            "rows": [{"data": getattr(x.data, lang), "edition": getattr(x.edition, lang), "licence": getattr(x.licence, lang), "url": x.url} for x in r.sources],
            "meta": [[t["report_version"], r.version], [t["generated"], fmt_date(r.generated, lang)]],
            "attribution_heading": t["attribution_heading"],
            "attribution": attribution(r, hazard_meta, lang),
            "disclaimer_heading": t["disclaimer_heading"],
            "disclaimer": t["disclaimer"],
        },
        "footer": f"pnct.singledev.eu · {s.dicofre} · {t['report_version']} {r.version}",
        "other_lang": t["other_lang"],
        "page_word": t["page"],
        "of_word": t["of"],
    }


# ---------------------------------------------------------------------------------------------
# Static map (CAOP only)
# ---------------------------------------------------------------------------------------------


def nice_length(target_m: float) -> float:
    exp = 10 ** math.floor(math.log10(target_m))
    for m in (5, 2, 1):
        if m * exp <= target_m:
            return m * exp
    return exp


def render_map(ctx: dict, dicofre: str, status: str, out: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from PIL import Image

    parishes, municipios, mainland = ctx["parishes"], ctx["municipios"], ctx["mainland"]
    geom = parishes.geometry[dicofre]
    minx, miny, maxx, maxy = geom.bounds
    w, h = maxx - minx, maxy - miny
    aspect = 1.0  # square frame: the map sits next to the facts on the first page
    side = max(w, h * aspect) * 1.35 + 400
    cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
    view = (cx - side / 2, cy - side / 2 / aspect, cx + side / 2, cy + side / 2 / aspect)

    fig = plt.figure(figsize=(3.2, 3.2 / aspect), dpi=250)
    ax = fig.add_axes((0, 0, 1, 1))
    ax.set_xlim(view[0], view[2])
    ax.set_ylim(view[1], view[3])
    ax.set_axis_off()
    ax.set_facecolor("white")
    near = parishes.cx[view[0] : view[2], view[1] : view[3]]
    same = near.index.str[:4] == dicofre[:4]
    if (~same).any():
        near[~same].plot(ax=ax, color="#f3f5f7", edgecolor="#ffffff", linewidth=0.4)
    near[same].plot(ax=ax, color="#e5e9ee", edgecolor="#ffffff", linewidth=0.6)
    municipios.cx[view[0] : view[2], view[1] : view[3]].boundary.plot(ax=ax, color="#5b6b73", linewidth=0.7)
    fill = {"pnct": PNCT, "not_pnct": OTHER, "disputed": DISPUTED}[status]
    parishes.loc[[dicofre]].plot(ax=ax, color=fill, alpha=0.85, edgecolor="#0b3d39", linewidth=0.9, hatch="////" if status == "disputed" else None)

    # Scale bar (language-neutral: "km" / "m").
    bar = nice_length((view[2] - view[0]) / 4)
    x0, y0 = view[0] + side * 0.05, view[1] + side * 0.05 / aspect
    ax.plot([x0, x0 + bar], [y0, y0], color="#111827", linewidth=1.6, solid_capstyle="butt")
    label = f"{bar / 1000:g} km" if bar >= 1000 else f"{bar:g} m"
    ax.text(x0 + bar / 2, y0 + side * 0.012, label, ha="center", va="bottom", fontsize=5.5, color="#111827")

    # Locator inset: mainland Portugal with the parish's place.
    inset = fig.add_axes((0.79, 0.55, 0.20, 0.44))
    inset.set_axis_off()
    inset.add_patch(plt.Rectangle((0, 0), 1, 1, transform=inset.transAxes, facecolor="white", edgecolor="#d5dbe1", linewidth=0.5, zorder=-1))
    mainland.plot(ax=inset, color="#e5e9ee", edgecolor="#5b6b73", linewidth=0.3)
    p = geom.representative_point()
    inset.plot([p.x], [p.y], marker="o", markersize=4, color=fill, markeredgecolor="#0b3d39", markeredgewidth=0.5)
    inset.set_aspect("equal")

    buf = io.BytesIO()
    fig.savefig(buf, format="png", facecolor="white")
    plt.close(fig)
    img = Image.open(buf).convert("RGB").quantize(colors=64, method=Image.Quantize.FASTOCTREE)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, format="PNG", optimize=True)


# ---------------------------------------------------------------------------------------------
# Workers
# ---------------------------------------------------------------------------------------------

_W: dict = {}


def load_context() -> dict:
    import geopandas as gpd
    import pyogrio
    import shapely

    if not CAOP_GPKG.exists():
        raise SystemExit(f"{CAOP_GPKG} is missing; run `uv run make download`")
    fr = pyogrio.read_dataframe(CAOP_GPKG, layer="cont_freguesias", columns=["dtmnfr", "area_ha"]).to_crs(3763).set_index("dtmnfr")
    mu = pyogrio.read_dataframe(CAOP_GPKG, layer="cont_municipios", columns=[]).to_crs(3763)
    nuts1 = pyogrio.read_dataframe(CAOP_GPKG, layer="cont_nuts1", columns=[]).to_crs(3763)
    mainland = gpd.GeoSeries([shapely.union_all(nuts1.geometry.values).simplify(500)], crs=3763)
    return {"parishes": fr, "municipios": mu, "mainland": mainland}


def read_parish_attrs() -> dict[str, dict]:
    import pyogrio

    df = pyogrio.read_dataframe(PARISHES, read_geometry=False)
    return {r.dicofre: {"freguesia": r.freguesia, "concelho": r.concelho, "distrito": r.distrito, "pnct": bool(r.pnct)} for r in df.itertuples()}


def init_worker(out_dir: str, generated: str) -> None:
    import rasterio
    import typst

    _W["ctx"] = load_context()
    _W["inp"] = rm.Inputs.load(read_parish_attrs())
    tif = landcheck_config.HAZARD.tif_path()
    _W["raster"] = rasterio.open(tif) if tif.exists() else None
    _W["typst"] = typst.Compiler(str(TEMPLATE), root=str(ROOT), font_paths=[str(FONTS)], ignore_system_fonts=True)
    _W["out"] = Path(out_dir)
    _W["generated"] = generated
    atexit.register(_close_worker)


def _close_worker() -> None:
    """Release the raster and the compiler before the interpreter tears down (quiet worker exit)."""
    if _W.get("raster") is not None:
        _W["raster"].close()
    _W.clear()


def build_one(dicofre: str) -> dict:
    from hazard_shares import shares_from_dataset

    started = time.perf_counter()
    ctx, inp, out = _W["ctx"], _W["inp"], _W["out"]
    geom = ctx["parishes"].geometry[dicofre]
    hazard_pct = None
    if _W["raster"] is not None:
        hazard_pct = shares_from_dataset(geom, _W["raster"], landcheck_config.HAZARD.nodata).pct()
    area_ha = round(geom.area / 1e4, 2)
    report = rm.build_report(inp, dicofre, area_ha=area_ha, hazard_pct=hazard_pct, generated=_W["generated"])

    map_path = out / "maps" / f"{dicofre}.png"
    render_map(ctx, dicofre, report.summary.status, map_path)
    files = {"map": _file_info(map_path)}
    stamp = dt.datetime.fromisoformat(_W["generated"]).replace(tzinfo=dt.timezone.utc)
    for lang in LANGS:
        data = view(report, lang, "/" + map_path.relative_to(ROOT).as_posix(), inp.landcheck_meta["hazard"])
        pdf = _W["typst"].compile(sys_inputs={"data": json.dumps(data, ensure_ascii=False)}, timestamp=stamp)
        path = out / lang / f"{dicofre}.pdf"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(pdf)
        files[lang] = _file_info(path)
    return {"dicofre": dicofre, "files": files, "hazard": hazard_pct, "seconds": round(time.perf_counter() - started, 3)}


def _file_info(p: Path) -> dict:
    b = p.read_bytes()
    return {"path": p.relative_to(ROOT).as_posix(), "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()}


# ---------------------------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------------------------


def select(codes: list[str], only: str | None, limit: int | None) -> list[str]:
    if only:
        wanted = [c.strip() for c in only.split(",") if c.strip()]
        unknown = sorted(set(wanted) - set(codes))
        if unknown:
            raise SystemExit(f"unknown DICOFRE: {', '.join(unknown)}")
        codes = wanted
    return codes[:limit] if limit else codes


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--only", default=os.environ.get("ONLY") or None, help="comma-separated DICOFRE codes")
    ap.add_argument("--limit", type=int, default=int(os.environ.get("LIMIT") or 0) or None)
    ap.add_argument("--jobs", type=int, default=int(os.environ.get("JOBS") or 0) or max(1, (os.cpu_count() or 2) - 2))
    args = ap.parse_args(argv)

    generated = os.environ.get("REPORT_DATE") or dt.date.today().isoformat()
    out = OUT_ROOT / rm.REPORT_VERSION
    attrs = read_parish_attrs()
    codes = select(sorted(attrs), args.only, args.limit)
    if not landcheck_config.HAZARD.tif_path().exists():
        print("warning: the ICNF hazard GeoTIFF is missing (uv run make landcheck-fetch); the hazard section will say 'not available'", file=sys.stderr)
    print(f"building {len(codes)} parishes x {len(LANGS)} languages into {out.relative_to(ROOT)} with {args.jobs} workers")

    started = time.perf_counter()
    results = []
    with ProcessPoolExecutor(max_workers=min(args.jobs, len(codes)), initializer=init_worker, initargs=(str(out), generated)) as pool:
        futures = {pool.submit(build_one, c): c for c in codes}
        for i, fut in enumerate(as_completed(futures), 1):
            results.append(fut.result())
            if i % 100 == 0 or i == len(codes):
                print(f"  {i}/{len(codes)} ({time.perf_counter() - started:.0f} s)")
    wall = time.perf_counter() - started
    results.sort(key=lambda r: r["dicofre"])

    pdf_bytes = {lang: sum(r["files"][lang]["bytes"] for r in results) for lang in LANGS}
    map_bytes = sum(r["files"]["map"]["bytes"] for r in results)
    inp = rm.Inputs.load(attrs)
    _, dates = rm.build_sources(inp)
    manifest = {
        "report_version": rm.REPORT_VERSION,
        "generated": generated,
        "data_dates": dates,
        "parishes": len(results),
        "languages": list(LANGS),
        "wall_seconds": round(wall, 1),
        "jobs": args.jobs,
        "pdf_bytes": pdf_bytes,
        "map_bytes": map_bytes,
        "r2_keys": "reports/<version>/<lang>/<dicofre>.pdf",
        "results": results,
    }
    # A partial run (ONLY/LIMIT) writes its own manifest so it never overwrites a full one.
    name = "manifest.json" if len(results) == len(attrs) else "manifest.partial.json"
    (out / name).write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    total = sum(pdf_bytes.values())
    print(f"done in {wall:.1f} s: {len(results) * len(LANGS)} PDFs, {total / 2**20:.1f} MiB "
          f"(EN {pdf_bytes['en'] / 2**20:.1f}, PT {pdf_bytes['pt'] / 2**20:.1f}); maps {map_bytes / 2**20:.1f} MiB; {out / name}")


if __name__ == "__main__":
    main()
