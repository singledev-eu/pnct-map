"""Mining and energy: minerals, overlaps, licences, solar repair, licence check and the committed data."""

import json
import sys
from pathlib import Path

import geopandas as gpd
import pytest
from shapely.geometry import Point, box

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import build_energy as be  # noqa: E402
import energy_config as cfg  # noqa: E402
import fetch_energy as fe  # noqa: E402

PARISHES = gpd.GeoDataFrame({"dicofre": ["010101", "010102"]}, geometry=[box(0, 0, 1000, 1000), box(1000, 0, 2000, 1000)], crs=3763)


def frame(rows, geoms):
    return gpd.GeoDataFrame(rows, geometry=geoms, crs=3763)


def test_minerals_split_on_commas_outside_brackets():
    assert be.substances("Feldspato, Lítio,  Quartzo") == ["feldspato", "lítio", "quartzo"]
    assert be.substances("Argilas especiais (Caulino, outras), Ouro, ouro") == ["argilas especiais (caulino, outras)", "ouro"]
    assert be.substances(None) == []


def area(name, status="Concedido"):
    return {"N_Cadastro": "x", "Denominação": name, "Situação_Atual": status, "Substância": "Ouro"}


def test_an_area_counts_in_each_parish_it_really_covers():
    parts = {"mining": frame([area(" A  B ")], [box(900, 0, 1500, 1000)]), "prospecting": frame([area("P", "Pedido")], [box(0, 0, 1003, 1000)])}
    areas, rows = be.mining(parts, PARISHES)
    assert areas == [["mining", "granted", "A B", ["ouro"]], ["prospecting", "applied", "P", ["ouro"]]]
    assert rows == {"010101": [[1, 100, 100], [0, 10, 10]], "010102": [[0, 50, 50]]}  # P's 0.3 ha in 010102 is a sliver


def test_an_unknown_status_stops_the_build():
    with pytest.raises(SystemExit, match="unknown status"):
        be.mining({"mining": frame([area("A", "Extinto")], [box(0, 0, 9, 9)])}, PARISHES)


def test_turbines_are_counted_by_licence_and_centre():
    df = frame({"Licença_Produção": ["LicProducao"] * 4, "Licença_Exploração": ["LicExploracao", None, "LicExploracao", None]}, [Point(x, 500).buffer(10) for x in (100, 200, 1004, 5000)])
    assert be.wind(df, PARISHES) == {"010101": [1, 1], "010102": [1, 0]}


def test_solar_blocks_of_a_plant_are_one_plant_and_batteries_are_left_out():
    def row(p, licence="LicExploracao", kind="CS", sub="Solar fotovoltaico"):
        return {"Processo": p, "Licença_Produção": "LicProducao", "Licença_Exploração": licence, "Tipo_Central": kind, "Sub-tipo_Instalação": sub}

    df = frame(
        [row(1), row(1), row(2, None), row(3, sub="SubEstacao"), row(4, kind="Armazenamento"), row(5, sub="UPAC")],
        [box(0, 0, 100, 100), box(200, 0, 300, 100), box(900, 0, 1100, 100), box(0, 500, 100, 600), box(0, 600, 100, 700), box(1500, 0, 1510, 10)],
    )
    assert be.solar(df, PARISHES) == {"010101": [1, 2, 1, 1], "010102": [1, 0, 1, 1]}  # the 100 m² rooftop (5) still counts as a plant


def test_a_plant_that_is_only_applied_for_stops_the_build():
    with pytest.raises(SystemExit, match="without a production licence"):
        be.wind(frame({"Licença_Produção": [None], "Licença_Exploração": [None]}, [Point(1, 1)]), PARISHES)


def test_only_the_listed_fields_are_stored():
    f = {"type": "Feature", "geometry": None, "properties": {"A": 1, "Diretor_Técnico__DT_": "someone"}}
    assert fe.keep({"features": [f]}, ("A",), "x")["features"][0]["properties"] == {"A": 1}
    with pytest.raises(SystemExit, match="missing fields"):
        fe.keep({"features": [f]}, ("B",), "x")


def test_a_changed_licence_stops_the_fetch():
    fe.check_licence("<ows:Fees>Licença utilização: CC BY 4.0 - https://creativecommons.org/licenses/by/4.0/</ows:Fees>", "x")
    for text in ("<ows:Fees>All rights reserved</ows:Fees>", "<x/>"):
        with pytest.raises(SystemExit, match="no longer states"):
            fe.check_licence(text, "x")


def test_no_personal_fields_are_requested():
    for s in cfg.SOURCES:
        assert not [f for f in s.fields if any(w in f for w in ("Diretor", "Titular", "Concessionário", "Proprietário"))]


def test_committed_data_matches_its_meta():
    data, meta = json.loads(cfg.OUT.read_text()), json.loads(cfg.META_OUT.read_text())
    n = {s["id"]: s["features"] for s in meta["sources"]}
    assert len(data["areas"]) == n["mining"] + n["prospecting"]
    turbines = sum(sum(p.get("w", [])) for p in data["parishes"].values())
    assert 0.995 * n["wind"] <= turbines <= n["wind"]
    assert meta["licence"] == "CC BY 4.0"
