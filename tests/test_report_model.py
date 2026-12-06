"""The paid report model (scripts/report_model.py) and its localized view, for the three sample parishes.

050520 Monsanto e Idanha-a-Velha (PNCT, rural), 160209 Dem (disputed), 110656 Arroios (not PNCT, urban).
Reads the committed web/data/*.json and data/processed/parishes_all.geojson (`make all`). The hazard
shares come from the ICNF GeoTIFF when it has been fetched, else from a fixed fixture.
"""

import dataclasses
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_reports as br  # noqa: E402
import landcheck_config  # noqa: E402
import report_model as rm  # noqa: E402
from polyline import polygon_url  # noqa: E402
from report_text import CHECKLIST, LANGS, MISSING, T  # noqa: E402

pytestmark = pytest.mark.skipif(not br.PARISHES.exists(), reason="data/processed/parishes_all.geojson not built (make all)")

SAMPLES = {"050520": "pnct", "160209": "disputed", "110656": "not_pnct"}
FIXTURE_HAZARD = {"1": 10.0, "2": 20.0, "3": 30.0, "4": 25.0, "5": 5.0, "none": 10.0}


@pytest.fixture(scope="module")
def inp():
    return rm.Inputs.load(br.read_parish_attrs())


@pytest.fixture(scope="module")
def reports(inp):
    return {code: rm.build_report(inp, code, area_ha=1234.5, hazard_pct=FIXTURE_HAZARD, generated="2026-12-06") for code in SAMPLES}


def walk(obj, path="report"):
    """Yields (path, value) for every leaf of a dataclass tree."""
    if isinstance(obj, rm.Field):
        yield path, obj
        return
    if dataclasses.is_dataclass(obj):
        for f in dataclasses.fields(obj):
            yield from walk(getattr(obj, f.name), f"{path}.{f.name}")
    elif isinstance(obj, (tuple, list)):
        for i, v in enumerate(obj):
            yield from walk(v, f"{path}[{i}]")
    else:
        yield path, obj


def test_field_is_value_or_missing():
    assert rm.ok(1).value == 1
    assert rm.gone("not_available").missing == "not_available"
    assert rm.maybe(None).missing == "not_available" and rm.maybe("").missing == "not_available" and rm.maybe(0).value == 0
    with pytest.raises(ValueError):
        rm.Field()
    with pytest.raises(ValueError):
        rm.Field(value=1, missing="not_available")
    with pytest.raises(ValueError):
        rm.gone("made_up_reason")


@pytest.mark.parametrize("code", SAMPLES)
def test_no_bare_none_anywhere(reports, code):
    """Every value is present or an explicit Field.missing: no None outside a Field."""
    for path, leaf in walk(reports[code]):
        if isinstance(leaf, rm.Field):
            assert (leaf.value is None) != (leaf.missing is None), path
        else:
            assert leaf is not None, path


@pytest.mark.parametrize("code,status", SAMPLES.items())
def test_status(reports, code, status):
    s = reports[code].summary
    assert s.status == status
    if status == "disputed":
        assert (s.legal_status, s.iefp_status) == ("pnct", "not_pnct")
        assert len(s.disputed_sources) >= 2
    else:
        assert s.legal_status == s.iefp_status == status and s.disputed_sources == ()


def test_pnct_rural_parish(reports, inp):
    r = reports["050520"]
    assert (r.summary.freguesia, r.summary.concelho, r.summary.distrito) == ("União das freguesias de Monsanto e Idanha-a-Velha", "Idanha-a-Nova", "Castelo Branco")
    links = r.before.links.value
    assert [l.kind for l in links] == ["parish_land", "parish_homes", "concelho_land"]  # Idanha-a-Nova is PNCT throughout
    shape = inp.shapes["050520"]["shape"]
    assert links[0].url == polygon_url("comprar", "terrenos", shape)  # the site's own URL (web/src/idealista.ts polygonUrl)
    assert links[1].url == polygon_url("comprar", "casas", shape)
    assert links[2].url == "https://www.idealista.pt/comprar-terrenos/idanha-a-nova/mapa-google"
    origin = r.services.origin.value
    assert origin == inp.services["parishes"]["from"][inp.services["parishes"]["codes"].index("050520")]


def test_curated_contacts(reports):
    for code in ("050520", "160209"):
        b = reports[code].before
        assert b.website.value.startswith("https://") and b.email.value.startswith("geral@")
        assert b.pdm_status.value in ("in_force", "unclear")


def test_disputed_parish_has_no_search_shape(reports):
    # Dem is not in the IEFP list, so build_shapes made no search shape for it: the links say so, never invent one.
    assert reports["160209"].before.links.missing == "no_shape"


def test_urban_non_pnct_parish(reports):
    r = reports["110656"]
    assert r.before.links.missing == "not_pnct_no_links"
    assert r.concelho.dico == "1106" and r.concelho.name == "Lisboa"
    # Lisboa has no PNCT parish, so its câmara was never curated: say so, never guess a contact.
    assert r.before.website.missing == r.before.pdm_url.missing == r.before.contacts_as_of.missing == "not_curated"


@pytest.mark.parametrize("code", SAMPLES)
def test_land_section(reports, code):
    land = reports[code].land
    assert land.rnap_included is False  # RNAP stays out until ICNF confirms its reuse terms
    assert land.not_covered == tuple(sorted(landcheck_config.BLOCKED))
    assert land.hazard.value == FIXTURE_HAZARD
    assert 0 <= land.natura_pct.value <= 100


@pytest.mark.parametrize("code", SAMPLES)
def test_services_match_the_site_data(reports, inp, code):
    rows = {s.category: s for s in reports[code].services.rows}
    assert tuple(rows) == rm.SERVICE_CATEGORIES
    res = inp.services["parishes"]
    i = res["codes"].index(code)
    for cat, s in rows.items():
        if res[cat]["t"][i] is None:
            assert s.seconds.missing == "no_route"
        else:
            assert s.seconds.value == res[cat]["t"][i] * 10 and s.metres.value == res[cat]["d"][i] * 100
            assert s.facility.value == inp.services["facilities"][cat]["name"][res[cat]["f"][i]]


@pytest.mark.parametrize("code", SAMPLES)
def test_concelho_stats_are_the_card_values(reports, inp, code):
    c = inp.concelhos["concelhos"][code[:4]]
    for s in reports[code].concelho.stats:
        assert s.value.value == c[s.key] if c.get(s.key) is not None else s.value.missing == "not_available"
        assert s.period and s.source and s.url.startswith("https://")


def test_missing_concelho_value_is_a_dash(inp):
    """A null in concelhos.json comes out as "—" with the reason, never a number."""
    stat = rm.Stat("sale_price_m2", rm.maybe(None), "2025", "INE", "https://www.ine.pt/")
    assert br.stat_text(stat, "en") == "— (not available)"
    assert br.stat_text(stat, "pt") == "— (não disponível)"


@pytest.mark.parametrize("code", SAMPLES)
@pytest.mark.parametrize("lang", LANGS)
def test_view_is_fully_resolved(reports, inp, code, lang):
    v = br.view(reports[code], lang, "/x.png", inp.landcheck_meta["hazard"])
    text = json.dumps(v, ensure_ascii=False)
    assert "None" not in text.replace('"note": null', "").replace(": null", "")
    assert "{" not in "".join(_strings(v)), "an unformatted template placeholder"
    assert v["freguesia"] == reports[code].summary.freguesia  # place names are never translated
    assert v["status"]["label"] == T[lang]["status"][SAMPLES[code]]
    hz = v["land"]["hazard"]["rows"]
    assert [r["text"] for r in hz] == (["10%", "20%", "30%", "25%", "5%", "10%"])
    assert len(v["before"]["checklist"]["groups"]) == len(CHECKLIST[lang])
    attribution = " ".join(v["sources"]["attribution"])
    for credit in ("CAOP 2025", "DGT", "ICNF", "OpenStreetMap", "ODbL", "INE", "SNS"):
        assert credit in attribution
    assert "RNAP" not in attribution  # not in the paid report


def _strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from _strings(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from _strings(v)


def test_number_formats():
    assert br.fmt_num(1234.5, 1, "en") == "1,234.5"
    assert br.fmt_num(1234.5, 1, "pt") == "1 234,5"
    assert br.fmt_pct(-3.4, "pt", signed=True) == "−3,4%"
    assert br.fmt_pct(0.02, "en") == "<0.1%" and br.fmt_pct(0, "en") == "0%"
    assert br.fmt_duration(30, "en") == "<1 min" and br.fmt_duration(3900, "pt") == "1 h 5 min"
    assert br.fmt_km(4250, "pt") == "4,2 km" or br.fmt_km(4250, "pt") == "4,3 km"
    assert br.fmt_date("2026-10-18", "pt") == "18 de outubro de 2026" and br.fmt_date("2026-10-18", "en") == "18 October 2026"


def test_text_tables_match():
    assert set(T["en"]) == set(T["pt"])
    for k, v in T["en"].items():
        if isinstance(v, dict):
            assert set(v) == set(T["pt"][k]), k
    assert set(T["en"]["blocked"]) == set(landcheck_config.BLOCKED) == set(T["en"]["blocked_reason"])
    assert set(T["en"]["category"]) == set(rm.SERVICE_CATEGORIES)
    assert all(set(m) == set(LANGS) for m in MISSING.values())


@pytest.mark.skipif(not landcheck_config.HAZARD.tif_path().exists(), reason="ICNF hazard GeoTIFF not fetched (make landcheck-fetch)")
@pytest.mark.parametrize("code", SAMPLES)
def test_real_hazard_shares_add_up(code):
    import pyogrio
    import rasterio
    from hazard_shares import shares_from_dataset

    gdf = pyogrio.read_dataframe(br.CAOP_GPKG, layer="cont_freguesias", columns=["dtmnfr"], where=f"dtmnfr = '{code}'").to_crs(3763)
    with rasterio.open(landcheck_config.HAZARD.tif_path()) as ds:
        pct = shares_from_dataset(gdf.geometry.iloc[0], ds, landcheck_config.HAZARD.nodata).pct()
    assert sum(pct.values()) == pytest.approx(100)
    assert all(v >= 0 for v in pct.values())
    if code == "110656":  # Arroios, central Lisbon: almost all built-up, so almost all unclassified
        assert pct["none"] > 90


@pytest.mark.parametrize("lang", LANGS)
def test_missing_hazard_says_so(inp, lang):
    """Without the ICNF GeoTIFF the hazard section prints the reason, never shares."""
    r = rm.build_report(inp, "050520", area_ha=None, hazard_pct=None, generated="2026-12-06")
    assert r.land.hazard.missing == "hazard_unavailable" and r.summary.area_ha.missing == "not_available"
    v = br.view(r, lang, "/x.png", inp.landcheck_meta["hazard"])
    assert v["land"]["hazard"]["rows"] is None
    assert v["land"]["hazard"]["missing"] == MISSING["hazard_unavailable"][lang]
    assert v["facts"][3][1] == f"— ({MISSING['not_available'][lang]})"


RESULT = {
    ("pnct", "en"): "Result: this parish is PNCT territory.",
    ("not_pnct", "en"): "Result: this parish is not PNCT territory.",
    ("disputed", "en"): "Result: not confirmed. The legal definition and the IEFP list disagree, so this report does not treat the parish as PNCT.",
    ("pnct", "pt"): "Resultado: esta freguesia é território PNCT.",
    ("not_pnct", "pt"): "Resultado: esta freguesia está fora do PNCT.",
    ("disputed", "pt"): "Resultado: por confirmar. A definição legal e a lista do IEFP divergem, pelo que este relatório não trata a freguesia como PNCT.",
}


@pytest.mark.parametrize("code", SAMPLES)
@pytest.mark.parametrize("lang", LANGS)
def test_pnct_result_in_words(reports, inp, code, lang):
    v = br.view(reports[code], lang, "/x.png", inp.landcheck_meta["hazard"])
    assert v["status"]["result"] == RESULT[(SAMPLES[code], lang)]
    # The disputed note is kept next to the result, and only for the disputed parish.
    assert (v["status"]["disputed_note"] is not None) == (SAMPLES[code] == "disputed")


@pytest.mark.parametrize("lang", LANGS)
def test_hazard_note_is_cited_not_suspended(lang):
    note = T[lang]["hazard_note"]
    assert "suspen" not in note.lower()  # the unsourced "contested and suspended" claim is gone
    assert "82/2021" in note and "56/2023" in note and "49/2022" in note
    assert ("art. 42 and 60" in note) if lang == "en" else ("art.ºs 42.º e 60.º" in note)


def test_sources_list_the_cited_acts(reports):
    labels = [s.data.en for s in reports["050520"].sources]
    assert any("Decreto-Lei 82/2021" in l and "56/2023" in l and "49/2022" in l for l in labels)
    assert rm.REPORT_VERSION == "0.1.1"
