"""The paid parish report's data model: one typed record per parish, language-neutral.

Every value is a `Field`: either a value or an explicit `missing` code (report_text.MISSING)
naming why it is absent. Nothing is estimated or filled in (CLAUDE.md, "No invented values").

The model is built from the committed site data (web/data/*.json), the PNCT status
(data/pnct_status.csv through web/data/pnct-status.json) and two offline inputs passed in by
build_reports.py: the parish area and the exact wildfire hazard shares (hazard_shares.py).
Idealista links are built with scripts/polyline.py from web/data/shapes.json, so they are the
site's own URLs (CLAUDE.md, "Link geometry").
"""

from __future__ import annotations

import json
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Generic, TypeVar

sys.path.insert(0, str(Path(__file__).resolve().parent))
import landcheck_config  # noqa: E402
from polyline import municipality_url, polygon_url  # noqa: E402
from report_text import MISSING  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
WEB_DATA = ROOT / "web/data"

# Bump when the report's content or layout changes; data changes are carried by the data dates.
REPORT_VERSION = "0.1.1"

T = TypeVar("T")


@dataclass(frozen=True)
class Field(Generic[T]):
    value: T | None = None
    missing: str | None = None

    def __post_init__(self) -> None:
        if (self.value is None) == (self.missing is None):
            raise ValueError(f"a Field holds a value or a missing code, not both or neither: {self!r}")
        if self.missing is not None and self.missing not in MISSING:
            raise ValueError(f"unknown missing code {self.missing!r}")


def ok(v: T) -> Field[T]:
    return Field(value=v)


def gone(code: str) -> Field:
    return Field(missing=code)


def maybe(v: T | None, code: str = "not_available") -> Field[T]:
    return ok(v) if v is not None and v != "" else gone(code)


@dataclass(frozen=True)
class Label:
    en: str
    pt: str


@dataclass(frozen=True)
class SourceRef:
    label: Label
    url: str


@dataclass(frozen=True)
class Summary:
    dicofre: str
    freguesia: str
    concelho: str
    distrito: str
    area_ha: Field[float]
    status: str  # pnct | not_pnct | disputed (the map's three states)
    legal_status: str  # pnct | not_pnct (the legal definition)
    iefp_status: str
    status_checked: str
    disputed_sources: tuple[SourceRef, ...]


@dataclass(frozen=True)
class Land:
    hazard: Field[dict[str, float]]  # "1".."5" and "none", percent, unrounded
    natura_pct: Field[float]
    natura_sites: tuple[str, ...]
    rnap_included: bool  # always False until ICNF confirms the RNAP terms
    not_covered: tuple[str, ...]  # landcheck_config.BLOCKED keys


@dataclass(frozen=True)
class Service:
    category: str
    facility: Field[str]  # "" = an unnamed facility (shown as "Unnamed ...")
    concelho: Field[str]
    seconds: Field[int]
    metres: Field[int]


@dataclass(frozen=True)
class Services:
    origin: Field[str]  # the parish's main settlement; missing = the polygon's point-on-surface
    rows: tuple[Service, ...]


@dataclass(frozen=True)
class Stat:
    key: str
    value: Field[float]
    period: str
    source: str
    url: str


@dataclass(frozen=True)
class Concelho:
    dico: str
    name: str
    stats: tuple[Stat, ...]


@dataclass(frozen=True)
class Link:
    kind: str  # report_text link_kind key
    url: str
    approx: bool = False


@dataclass(frozen=True)
class BeforeBuying:
    website: Field[str]
    email: Field[str]
    phone: Field[str]
    urbanism_url: Field[str]
    pdm_url: Field[str]
    pdm_status: Field[str]  # in_force | unclear
    contacts_as_of: Field[str]
    snit_url: str
    links: Field[tuple[Link, ...]]


@dataclass(frozen=True)
class Source:
    data: Label
    edition: Label
    licence: Label
    url: str


@dataclass(frozen=True)
class Report:
    version: str
    generated: str  # ISO date
    summary: Summary
    land: Land
    services: Services
    concelho: Concelho
    before: BeforeBuying
    sources: tuple[Source, ...]
    data_dates: dict[str, str] = field(default_factory=dict)

    def to_json(self) -> dict:
        return asdict(self)


# ---------------------------------------------------------------------------------------------
# Inputs
# ---------------------------------------------------------------------------------------------

SERVICE_CATEGORIES = ("health", "emergency", "supermarket", "school1", "school3", "pharmacy", "station")
STATS = ("population", "census_change", "density", "ageing_index", "sale_price_m2", "income_per_taxpayer", "monthly_earnings")


@dataclass
class Inputs:
    """The committed site data the model reads (loaded once per process)."""

    parishes: dict[str, dict]  # dicofre -> {freguesia, concelho, distrito, pnct}
    pnct_status: dict
    protection: dict
    protected_meta: dict
    services: dict
    services_meta: dict
    concelhos: dict
    landcheck_meta: dict
    shapes: dict
    _service_index: dict[str, int] = field(default_factory=dict)
    concelho_names: dict[str, str] = field(default_factory=dict)  # DICO -> concelho name

    @classmethod
    def load(cls, parishes: dict[str, dict]) -> "Inputs":
        def read(name: str) -> dict:
            return json.loads((WEB_DATA / name).read_text(encoding="utf-8"))

        inp = cls(
            parishes=parishes,
            pnct_status=read("pnct-status.json"),
            protection=read("protection.json"),
            protected_meta=read("protected.meta.json"),
            services=read("services.json"),
            services_meta=read("services.meta.json"),
            concelhos=read("concelhos.json"),
            landcheck_meta=read("landcheck.meta.json"),
            shapes=read("shapes.json"),
        )
        inp._service_index = {c: i for i, c in enumerate(inp.services["parishes"]["codes"])}
        inp.concelho_names = {code[:4]: p["concelho"] for code, p in parishes.items()}
        return inp


# ---------------------------------------------------------------------------------------------
# Builders (one per section)
# ---------------------------------------------------------------------------------------------


def build_summary(inp: Inputs, dicofre: str, area_ha: float | None) -> Summary:
    p = inp.parishes[dicofre]
    disputed = inp.pnct_status["disputed"].get(dicofre)
    if disputed:
        status, legal, iefp = "disputed", disputed["legal"], disputed["iefp"]
        sources = tuple(SourceRef(Label(s["en"], s["pt"]), s["url"]) for s in disputed["sources"])
    else:
        status = legal = iefp = "pnct" if p["pnct"] else "not_pnct"
        sources = ()
    return Summary(
        dicofre=dicofre,
        freguesia=p["freguesia"],
        concelho=p["concelho"],
        distrito=p["distrito"],
        area_ha=maybe(area_ha),
        status=status,
        legal_status=legal,
        iefp_status=iefp,
        status_checked=inp.pnct_status["checked"],
        disputed_sources=sources,
    )


def build_land(inp: Inputs, dicofre: str, hazard_pct: dict[str, float] | None) -> Land:
    prot = inp.protection["freguesias"].get(dicofre, {}).get("protection")
    natura_pct = maybe(prot.get("natura_pct") if prot else None)
    areas = inp.protection["areas"]
    sites = tuple(areas[i]["name"] for i in (prot or {}).get("areas", []) if areas[i]["cat"] == "natura")
    return Land(
        hazard=maybe(hazard_pct, "hazard_unavailable"),
        natura_pct=natura_pct,
        natura_sites=sites,
        rnap_included=False,
        not_covered=tuple(sorted(landcheck_config.BLOCKED)),
    )


def build_services(inp: Inputs, dicofre: str) -> Services:
    res = inp.services["parishes"]
    i = inp._service_index.get(dicofre)
    if i is None:
        return Services(origin=gone("not_available"), rows=tuple(Service(c, *(gone("not_available"),) * 4) for c in SERVICE_CATEGORIES))
    rows = []
    for cat in SERVICE_CATEGORIES:
        col = res[cat]
        f, t, d = col["f"][i], col["t"][i], col["d"][i]
        if f is None or t is None or d is None:
            rows.append(Service(cat, *(gone("no_route"),) * 4))
            continue
        fac = inp.services["facilities"][cat]
        name = fac["name"][f]
        rows.append(Service(
            category=cat,
            facility=ok(name or ""),  # "" = unnamed in OSM, labelled in the view
            concelho=maybe(inp.concelho_names.get(fac["concelho"][f])),  # facilities carry the DICO
            seconds=ok(int(t) * 10),  # services.json: t in 10 s steps, d in 100 m steps
            metres=ok(int(d) * 100),
        ))
    return Services(origin=maybe(res["from"][i]), rows=tuple(rows))


def build_concelho(inp: Inputs, dicofre: str) -> Concelho:
    dico = dicofre[:4]
    c = inp.concelhos["concelhos"].get(dico, {})
    fields_meta = inp.concelhos["fields"]
    stats = tuple(
        Stat(key=k, value=maybe(c.get(k)), period=fields_meta[k]["as_of"], source=fields_meta[k]["source"], url=fields_meta[k]["url"])
        for k in STATS
    )
    return Concelho(dico=dico, name=inp.parishes[dicofre]["concelho"], stats=stats)


def _links(inp: Inputs, summary: Summary) -> Field[tuple[Link, ...]]:
    """The site's links (web/src/links.ts getLinks), for the default search and for homes."""
    if summary.status == "not_pnct":
        return gone("not_pnct_no_links")
    shape = inp.shapes.get(summary.dicofre)
    links = []
    if shape:
        links.append(Link("parish_land", polygon_url("comprar", "terrenos", shape["shape"]), bool(shape["approx"])))
        links.append(Link("parish_homes", polygon_url("comprar", "casas", shape["shape"]), bool(shape["approx"])))
    in_concelho = [p for code, p in inp.parishes.items() if code[:4] == summary.dicofre[:4]]
    if in_concelho and all(p["pnct"] for p in in_concelho):
        links.append(Link("concelho_land", municipality_url("comprar", "terrenos", summary.concelho)))
    return ok(tuple(links)) if links else gone("no_shape")


def build_before(inp: Inputs, summary: Summary) -> BeforeBuying:
    contacts = inp.concelhos["concelhos"].get(summary.dicofre[:4], {}).get("contacts") or {}
    # No contacts block at all: the concelho was not curated (only concelhos with PNCT parishes are).
    absent = "no_contact" if contacts else "not_curated"
    get = lambda k: maybe(contacts.get(k), absent)  # noqa: E731
    return BeforeBuying(
        website=get("website"),
        email=get("email"),
        phone=get("phone"),
        urbanism_url=get("urbanism_url"),
        pdm_url=get("pdm_url"),
        pdm_status=get("pdm_status"),
        contacts_as_of=maybe(contacts.get("as_of"), absent),
        snit_url=inp.concelhos["snit_url"],
        links=_links(inp, summary),
    )


CC_BY = Label("CC BY 4.0", "CC BY 4.0")


def build_sources(inp: Inputs) -> tuple[tuple[Source, ...], dict[str, str]]:
    hz = inp.landcheck_meta["hazard"]
    natura = next(c for c in inp.protected_meta["categories"] if c["id"] == "natura")
    sm = inp.services_meta["sources"]
    cf = inp.concelhos["fields"]
    ine_years = sorted({cf[k]["as_of"] for k in STATS})
    sources = (
        Source(Label("Parish boundaries: CAOP 2025, DGT", "Limites das freguesias: CAOP 2025, DGT"),
               Label("CAOP 2025 Continente", "CAOP 2025 Continente"), CC_BY,
               "https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop"),
        Source(Label("PNCT: Portaria 208/2017 (legal definition), cross-checked against the IEFP list",
                     "PNCT: Portaria 208/2017 (definição legal), comparada com a lista do IEFP"),
               Label(f"IEFP list of 2026-02-04; checked {inp.pnct_status['checked']}", f"Lista do IEFP de 04-02-2026; verificada em {inp.pnct_status['checked']}"),
               Label("Public administrative documents", "Documentos administrativos públicos"), inp.pnct_status["legal"]["url"]),
        Source(Label(f"Wildfire hazard: ICNF, {hz['title']['en']}", f"Perigosidade de incêndio rural: ICNF, {hz['title']['pt']}"),
               Label(f"Dataset of {hz['reference_date']}; downloaded from {hz['download_url']} on {hz['fetched']}",
                     f"Dados de {hz['reference_date']}; transferidos de {hz['download_url']} em {hz['fetched']}"),
               Label(hz["licence"]["en"], hz["licence"]["pt"]), hz["download_url"]),
        Source(Label("Hazard map and building rules: Decreto-Lei 82/2021 (SGIFR), art. 42 and 60, as amended by Decreto-Lei 49/2022 (art. 3) and Decreto-Lei 56/2023",
                     "Carta de perigosidade e edificação: Decreto-Lei n.º 82/2021 (SGIFR), art.ºs 42.º e 60.º, na redação dos Decretos-Leis n.º 49/2022 (art.º 3.º) e n.º 56/2023"),
               Label("Diário da República, 1.ª série; read 2026-12-06 (later amendments: Decreto-Lei 6/2025 and 86/2026, art. 79 only)",
                     "Diário da República, 1.ª série; lido em 06-12-2026 (alterações posteriores: Decretos-Leis n.º 6/2025 e n.º 86/2026, só o art.º 79.º)"),
               Label("Public legislation", "Legislação pública"), "https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-lei/2021-172745166"),
        Source(Label(natura["source"], natura["pt"]["source"]), Label(f"Version {natura['as_of']}", f"Versão {natura['pt']['as_of']}"),
               Label(natura["licence"], natura["pt"]["licence"]), natura["url"]),
        Source(Label("Services and road graph: © OpenStreetMap contributors", "Serviços e rede viária: © contribuidores do OpenStreetMap"),
               Label(f"Geofabrik extract, data up to {sm['osm']['date']}", f"Extrato Geofabrik, dados até {sm['osm']['date']}"),
               Label(sm["osm"]["licence"], sm["osm"]["licence"]), "https://www.openstreetmap.org/copyright"),
        Source(Label("SNS emergency services: SNS (ACSS/DE-SNS)", "Urgências do SNS: SNS (ACSS/DE-SNS)"),
               Label(f"Data period {sm['sns']['period']}, fetched {sm['sns']['fetched']}", f"Período {sm['sns']['period']}, obtido em {sm['sns']['fetched']}"),
               Label(sm["sns"]["licence"], sm["sns"]["licence"]), sm["sns"]["url"]),
        Source(Label("Concelho figures: INE", "Valores do concelho: INE"),
               Label(f"Indicators of {', '.join(ine_years)} (year per row above)", f"Indicadores de {', '.join(ine_years)} (ano em cada linha acima)"),
               CC_BY, "https://www.ine.pt/"),
        Source(Label("Câmara contacts and PDM links: each câmara's website", "Contactos e PDM: o site de cada câmara"),
               Label(f"Checked by hand, {cf['contacts']['as_of']}", f"Verificados à mão, {cf['contacts']['as_of']}"),
               Label("Links and generic institutional contacts", "Ligações e contactos institucionais genéricos"), cf["contacts"]["url"]),
    )
    dates = {
        "caop": "2025",
        "pnct_checked": inp.pnct_status["checked"],
        "hazard": hz["reference_date"],
        "hazard_fetched": hz["fetched"],
        "natura": natura["as_of"],
        "osm": sm["osm"]["date"],
        "sns": sm["sns"]["period"],
        "ine": "/".join(ine_years),
        "contacts": cf["contacts"]["as_of"],
    }
    return sources, dates


def build_report(inp: Inputs, dicofre: str, *, area_ha: float | None, hazard_pct: dict[str, float] | None, generated: str) -> Report:
    summary = build_summary(inp, dicofre, area_ha)
    sources, dates = build_sources(inp)
    return Report(
        version=REPORT_VERSION,
        generated=generated,
        summary=summary,
        land=build_land(inp, dicofre, hazard_pct),
        services=build_services(inp, dicofre),
        concelho=build_concelho(inp, dicofre),
        before=build_before(inp, summary),
        sources=sources,
        data_dates=dates,
    )
