"""Build the "Mining and energy" data: what DGEG's register has inside each parish.

Inputs:  data/external/dgeg/ (scripts/fetch_energy.py), data/processed/parishes_all.geojson
Outputs: web/data/energy.json       lazy
         web/data/energy.meta.json  bundled: sources, licence, dates, totals

energy.json:
  areas     [[kind, status, name, substances (Portuguese, as registered)]]: mining concessions and prospecting areas
  parishes  {dicofre: {m: [[index in areas, hectares in the parish, % of the parish]], largest first
                       w: [turbines with an operating licence, turbines the register has only a production licence for]
                       s: [plants operating, their hectares, plants with only a production licence there, their hectares]}}
A parish without anything is left out. Areas are measured in ETRS89 / Portugal TM06. A turbine belongs to the parish its
centre is in; a solar plant (one licence process) counts in every parish it covers by half a hectare or more, or whole if
it is smaller than that.

Usage: uv run python scripts/build_energy.py
"""

from __future__ import annotations

import json

import geopandas as gpd

import energy_config as cfg

PARISHES = cfg.ROOT / "data/processed/parishes_all.geojson"
TM06 = 3763


def clean_name(name: str | None) -> str:
    return " ".join((name or "").split())


def substances(raw: str | None) -> list[str]:
    """'Feldspato, Lítio' -> ['feldspato', 'lítio']; a comma inside brackets doesn't split."""
    out, depth, word = [], 0, ""
    for ch in (raw or "") + ",":
        depth += (ch == "(") - (ch == ")")
        if ch == "," and depth <= 0:
            if word.strip():
                out.append(" ".join(word.lower().split()))
            word = ""
        else:
            word += ch
    return list(dict.fromkeys(out))


def overlaps(items: gpd.GeoDataFrame, parishes: gpd.GeoDataFrame, keep_small: bool = False) -> gpd.GeoDataFrame:
    """One row per item and parish with the shared area in m²; slivers are dropped (small whole items optionally kept)."""
    whole = items.geometry.area.rename("whole")
    cut = gpd.overlay(items.reset_index(names="item"), parishes[["dicofre", "geometry"]], how="intersection", keep_geom_type=True)
    cut["m2"] = cut.geometry.area
    cut = cut.join(whole, on="item")
    big = cut["m2"] >= cfg.MIN_OVERLAP_M2
    if keep_small:  # a rooftop plant: in the parish that holds most of it
        big |= (cut["whole"] < 2 * cfg.MIN_OVERLAP_M2) & (cut["m2"] == cut.groupby("item")["m2"].transform("max"))
    return cut[big]


def mining(parts: dict[str, gpd.GeoDataFrame], parishes: gpd.GeoDataFrame) -> tuple[list, dict[str, list]]:
    areas, rows = [], {}
    size = parishes.set_index("dicofre").geometry.area
    for kind in ("mining", "prospecting"):
        df = parts[kind].reset_index(drop=True)
        unknown = set(df["Situação_Atual"]) - set(cfg.STATUS)
        if unknown:
            raise SystemExit(f"{kind}: unknown status {sorted(map(str, unknown))}")
        first = len(areas)
        areas += [[kind, cfg.STATUS[r["Situação_Atual"]], clean_name(r["Denominação"]), substances(r["Substância"])] for _, r in df.iterrows()]
        for _, r in overlaps(df, parishes).iterrows():
            rows.setdefault(r["dicofre"], []).append([first + r["item"], round(r["m2"] / 1e4), min(100, round(r["m2"] / size[r["dicofre"]] * 100))])
    return areas, {k: sorted(v, key=lambda x: (-x[1], x[0])) for k, v in rows.items()}


def check_production(df: gpd.GeoDataFrame, name: str) -> None:
    other = set(df["Licença_Produção"]) - {cfg.PRODUCTION}
    if other:
        raise SystemExit(f"{name}: records without a production licence: {sorted(map(str, other))}")


def wind(df: gpd.GeoDataFrame, parishes: gpd.GeoDataFrame) -> dict[str, list[int]]:
    check_production(df, "wind")
    points = gpd.GeoDataFrame({"operating": df["Licença_Exploração"] == cfg.OPERATING}, geometry=df.geometry.centroid, crs=df.crs)
    joined = gpd.sjoin(points, parishes[["dicofre", "geometry"]], predicate="within")
    return {k: [int(g["operating"].sum()), int((~g["operating"]).sum())] for k, g in joined.groupby("dicofre")}


def solar(df: gpd.GeoDataFrame, parishes: gpd.GeoDataFrame) -> dict[str, list[int]]:
    df = df[(df["Tipo_Central"] == "CS") & df["Sub-tipo_Instalação"].isin(cfg.SOLAR_SUBTYPES)].copy()
    check_production(df, "solar")
    df["geometry"] = df.geometry.make_valid()
    df["operating"] = df["Licença_Exploração"] == cfg.OPERATING
    plants = df[["Processo", "operating", "geometry"]].dissolve(["Processo", "operating"]).reset_index()
    out: dict[str, list[int]] = {}
    for k, g in overlaps(plants, parishes, keep_small=True).groupby("dicofre"):
        on, off = g[g["operating"]], g[~g["operating"]]
        out[k] = [len(on), round(on["m2"].sum() / 1e4), len(off), round(off["m2"].sum() / 1e4)]
    return out


def build(parts: dict[str, gpd.GeoDataFrame], parishes: gpd.GeoDataFrame) -> dict:
    parishes = parishes.to_crs(TM06)
    parts = {k: v.to_crs(TM06) for k, v in parts.items()}
    areas, m = mining(parts, parishes)
    w, s = wind(parts["wind"], parishes), solar(parts["solar"], parishes)
    result = {}
    for d in sorted(m.keys() | w.keys() | s.keys()):
        result[d] = {name: part[d] for name, part in (("m", m), ("w", w), ("s", s)) if d in part}
    return {"areas": areas, "parishes": result}


def main() -> None:
    fetched = json.loads((cfg.CACHE / "fetch.json").read_text(encoding="utf-8"))
    parts = {s.key: gpd.read_file(cfg.CACHE / f"{s.key}.geojson") for s in cfg.SOURCES}
    data = build(parts, gpd.read_file(PARISHES))
    p = data["parishes"].values()
    meta = {
        "authors": cfg.AUTHORS, "licence": cfg.LICENCE, "licence_url": cfg.LICENCE_URL,
        "fetched": min(v["fetched"] for v in fetched.values()),
        "sources": [{"id": s.key, "title": s.title, "url": s.page, "features": fetched[s.key]["features"]} for s in cfg.SOURCES],
        "parishes": {"mining": sum("m" in x for x in p), "wind": sum("w" in x for x in p), "solar": sum("s" in x for x in p)},
    }
    cfg.OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    cfg.META_OUT.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{cfg.OUT.name}: {cfg.OUT.stat().st_size // 1024} KB, {len(data['parishes'])} parishes, {meta['parishes']}")


if __name__ == "__main__":
    main()
