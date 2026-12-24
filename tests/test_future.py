"""The "future" slider: area weights, sea cells, model statistics, JSON-stat reading and the committed data."""

import json
import sys
from pathlib import Path

import numpy as np
import pytest
from rasterio.transform import from_origin

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import build_future as bf  # noqa: E402
import future_config as cfg  # noqa: E402


def box(w, s, e, n):
    return {"type": "Polygon", "coordinates": [[[w, s], [e, s], [e, n], [w, n], [w, s]]]}


GRID = from_origin(0, 2, 1, 1)  # 2 x 2 cells of 1 degree, north-west corner at (0, 2)
VALUES = np.array([[10.0, 20.0], [30.0, 40.0]])
ALL = np.ones((2, 2), bool)


def test_weights_follow_the_area_of_each_cell():
    # the whole north-west cell and half of the north-east one: (10 * 1 + 20 * 0.5) / 1.5
    w = bf.cell_weights([box(0, 1, 1.5, 2)], GRID, (2, 2))
    assert bf.parish_means(w, VALUES, ALL)[0] == pytest.approx(20 / 1.5)


def test_sea_cells_are_left_out_not_counted_as_zero():
    w = bf.cell_weights([box(0, 1, 1.5, 2)], GRID, (2, 2))
    assert bf.parish_means(w, VALUES, np.array([[True, False], [True, True]]))[0] == pytest.approx(10)


def test_a_parish_mostly_without_data_stops_the_build():
    w = bf.cell_weights([box(0, 1, 1.5, 2)], GRID, (2, 2))
    with pytest.raises(SystemExit):
        bf.parish_means(w, VALUES, np.array([[False, True], [True, True]]))


def test_a_parish_outside_the_grid_stops_the_build():
    with pytest.raises(SystemExit):
        bf.cell_weights([box(5, 5, 6, 6)], GRID, (2, 2))


def test_model_stats_are_median_lowest_highest():
    assert bf.model_stats(np.array([[1.0], [9.0], [2.0], [3.0], [4.0]])).ravel().tolist() == [3, 1, 9]


def jsonstat(drop=None):
    """One region; the value is 1000 * projection + year."""
    projections, years = list(cfg.PROJECTIONS), [str(y) for y in cfg.YEARS]
    dims = {"freq": ["A"], "sex": ["T"], "age": ["TOTAL"], "projection": projections, "unit": ["PER"], "geo": ["PT111"], "time": years}
    value = {str(i * len(years) + j): 1000 * i + int(y) for i in range(len(projections)) for j, y in enumerate(years)}
    value.pop(drop, None)
    return {"id": list(dims), "size": [len(v) for v in dims.values()], "dimension": {d: {"category": {"index": {k: i for i, k in enumerate(v)}}} for d, v in dims.items()}, "value": value}


def test_population_reads_the_right_cells():
    pop = bf.population(jsonstat(), {"PT111"})["PT111"]
    assert pop["BSL"] == cfg.YEARS
    assert pop["LFRT"][-1] == 1000 + cfg.YEARS[-1]


def test_a_gap_in_the_population_stops_the_build():
    with pytest.raises(SystemExit):
        bf.population(jsonstat(drop="3"), {"PT111"})


def test_climate_files_are_complete_and_distinct():
    keys = cfg.climate_keys()
    assert len(keys) == len(set(keys)) == 3 * (1 + 2 * 5 * 3)


@pytest.fixture(scope="module")
def committed():
    return json.loads(cfg.OUT.read_text(encoding="utf-8"))


def test_the_committed_data_is_complete(committed):
    assert len(committed["parishes"]) == 3049
    assert {len(p["next"]) for p in committed["parishes"].values()} == {3 * 2 * 3 * 3}
    assert {c[:4] for c in committed["parishes"]} == set(committed["concelhos"])
    assert set(committed["concelhos"].values()) == set(committed["regions"])


def test_the_mainland_gets_warmer_in_every_model(committed):
    for code, p in committed["parishes"].items():
        lowest = p["next"][2 * 0 + 3 * 3 + 1]  # tmean, 2041-2070, ssp126, lowest model
        assert lowest >= p["ref"][0], code
