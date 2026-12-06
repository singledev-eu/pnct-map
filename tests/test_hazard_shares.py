"""The paid report's exact wildfire hazard shares (scripts/hazard_shares.py), on hand-computed fixtures.

A 4 x 4 grid of 10 m cells with its top-left corner at (0, 40); rows run top to bottom:

    row 0 (y 30..40):  1  1  2  2
    row 1 (y 20..30):  1  1  2  2
    row 2 (y 10..20):  3  3 15  4      15 = no data ("not classified")
    row 3 (y  0..10):  3  3  5  5

Every expected area below was worked out by hand from cell overlaps (in the comments).
"""

import sys
from pathlib import Path

import numpy as np
import pytest
import rasterio
from rasterio.io import MemoryFile
from rasterio.transform import from_origin
from shapely.geometry import MultiPolygon, Polygon, box

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from hazard_shares import cell_weights, shares_for, shares_from_dataset  # noqa: E402

GRID = np.array(
    [
        [1, 1, 2, 2],
        [1, 1, 2, 2],
        [3, 3, 15, 4],
        [3, 3, 5, 5],
    ],
    dtype=np.uint8,
)
TRANSFORM = from_origin(0, 40, 10, 10)
NODATA = 15


def areas(result):
    return {**{str(c): round(a, 6) for c, a in result.area_by_class.items()}, "none": round(result.not_classified, 6)}


def test_offset_rectangle_cuts_cells():
    # x 5..25, y 5..35: column overlaps 5, 10, 5 m (cols 0-2); row overlaps 5, 10, 10, 5 m (rows 0-3).
    # row 0: 25 (1) 50 (1) 25 (2) | row 1: 50 (1) 100 (1) 50 (2)
    # row 2: 50 (3) 100 (3) 50 (none) | row 3: 25 (3) 50 (3) 25 (5)
    r = shares_for(box(5, 5, 25, 35), GRID, TRANSFORM, NODATA)
    assert r.polygon_area == pytest.approx(600)
    assert areas(r) == {"1": 225, "2": 75, "3": 225, "4": 0, "5": 25, "none": 50}
    pct = r.pct()
    assert pct["1"] == pytest.approx(37.5) and pct["2"] == pytest.approx(12.5) and pct["5"] == pytest.approx(25 / 6)
    assert sum(pct.values()) == pytest.approx(100)


def test_triangle_halves_the_diagonal_cells():
    # (0,0)-(40,0)-(0,40): cells below the diagonal (col < row) whole, the 4 diagonal cells halved (50 m² each).
    # whole: (1,0)=1, (2,0)=3, (2,1)=3, (3,0)=3, (3,1)=3, (3,2)=5 -> 1: 100, 3: 400, 5: 100
    # halves: (0,0)=1, (1,1)=1, (2,2)=none, (3,3)=5 -> 1: +100, none: 50, 5: +50
    r = shares_for(Polygon([(0, 0), (40, 0), (0, 40)]), GRID, TRANSFORM, NODATA)
    assert areas(r) == {"1": 200, "2": 0, "3": 400, "4": 0, "5": 150, "none": 50}


def test_area_outside_the_raster_is_not_classified():
    # x 30..50, y 30..40: cell (0,3) = 2 is whole (100 m²); x 40..50 lies off the grid (100 m², not classified).
    r = shares_for(box(30, 30, 50, 40), GRID, TRANSFORM, NODATA)
    assert areas(r) == {"1": 0, "2": 100, "3": 0, "4": 0, "5": 0, "none": 100}


def test_hole_is_left_out():
    # The whole grid (1600 m²) minus the hole x 10..30, y 10..30 = cells (1,1)=1, (1,2)=2, (2,1)=3, (2,2)=none.
    # 1: 4 cells - 1, 2: 4 - 1, 3: 4 - 1, 4: 1, 5: 2, none: 1 - 1  (x 100 m²)
    r = shares_for(Polygon(box(0, 0, 40, 40).exterior.coords, [box(10, 10, 30, 30).exterior.coords]), GRID, TRANSFORM, NODATA)
    assert r.polygon_area == pytest.approx(1200)
    assert areas(r) == {"1": 300, "2": 300, "3": 300, "4": 100, "5": 200, "none": 0}


def test_multipolygon_parts_add_up():
    # Two cells far apart: (0,0) = 1 and (3,3) = 5, each whole.
    r = shares_for(MultiPolygon([box(0, 30, 10, 40), box(30, 0, 40, 10)]), GRID, TRANSFORM, NODATA)
    assert areas(r) == {"1": 100, "2": 0, "3": 0, "4": 0, "5": 100, "none": 0}


def test_tiny_polygon_inside_one_cell():
    # A 2 x 3 m box inside cell (2,3) = 4.
    r = shares_for(box(33, 12, 35, 15), GRID, TRANSFORM, NODATA)
    assert areas(r) == {"1": 0, "2": 0, "3": 0, "4": 6, "5": 0, "none": 0}


def test_weights_match_area_on_an_irregular_polygon():
    # A rotated, many-sided polygon on a fine grid: the weights must add up to its area (the built-in self-check).
    t = np.linspace(0, 2 * np.pi, 97, endpoint=False)
    rad = 180 + 60 * np.sin(5 * t)
    poly = Polygon(np.c_[500 + rad * np.cos(t), 500 + rad * np.sin(t)])
    w = cell_weights(poly, from_origin(0, 1000, 7, 7), (143, 143))
    assert w.sum() == pytest.approx(poly.area, rel=1e-9)
    assert w.max() == pytest.approx(49) and w.min() == 0


def test_unexpected_raster_value_raises():
    bad = GRID.copy()
    bad[0, 0] = 9
    with pytest.raises(ValueError, match="unexpected raster values"):
        shares_for(box(0, 0, 40, 40), bad, TRANSFORM, NODATA)


def test_dataset_window_matches_array():
    profile = {"driver": "GTiff", "height": 4, "width": 4, "count": 1, "dtype": "uint8", "crs": "EPSG:3763", "transform": TRANSFORM}
    with MemoryFile() as mem:
        with mem.open(**profile) as ds:
            ds.write(GRID, 1)
        with mem.open() as ds:
            for poly in (box(5, 5, 25, 35), Polygon([(0, 0), (40, 0), (0, 40)]), box(30, 30, 50, 40)):
                assert areas(shares_from_dataset(poly, ds, NODATA)) == areas(shares_for(poly, GRID, TRANSFORM, NODATA))


def test_rejects_rotated_grids():
    with pytest.raises(ValueError, match="north-up"):
        cell_weights(box(0, 0, 1, 1), rasterio.Affine(10, 0, 0, 0, 10, 0), (4, 4))
