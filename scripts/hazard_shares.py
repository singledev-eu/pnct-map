"""Exact share of a polygon's area in each wildfire hazard class (the paid parish report).

The ICNF structural hazard map (landcheck_config.HAZARD) is a 25 m north-up grid in EPSG:3763.
A parish (CAOP 2025, full resolution, EPSG:3763) covers some cells wholly and cuts others; this
module weighs every cell by the exact area of its intersection with the polygon, so the shares
are the polygon's area split by class, not a count of cell centres. Same CRS and geometry as
the protected-area shares (build_protected.py): unsimplified CAOP in EPSG:3763.

Method, per polygon:
  1. read the window of the grid around the polygon (one extra cell on each side);
  2. the cells the boundary touches (rasterised with all_touched, then grown by one cell, so no
     cut cell can be missed) get their exact intersection area from shapely, block by block
     (the polygon is first clipped to each 32 x 32-cell block, so each box meets a small piece);
  3. every other cell lies wholly inside or wholly outside: its centre decides, full cell area;
  4. self-check: the weights must add up to the polygon's area (relative error < 1e-9),
     otherwise the computation raises instead of printing a wrong share.

Classes: 1-5 (Very low .. Very high); `nodata` (15 in the ICNF file) and any cell the raster
does not reach count as "not classified". Any other raster value raises.
The result is a hazard classification of the land, never a building rule.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import shapely
from affine import Affine
from rasterio.features import geometry_mask
from rasterio.windows import Window

CLASSES = (1, 2, 3, 4, 5)
BLOCK = 32  # cells per side of the clipping blocks for the cut cells
REL_TOL = 1e-9


@dataclass(frozen=True)
class HazardShares:
    """Area (m²) per class and not classified, and the polygon's area. Shares are in percent."""

    area_by_class: dict[int, float]
    not_classified: float
    polygon_area: float

    def pct(self) -> dict[str, float]:
        """{"1": .., .., "5": .., "none": ..} in percent, unrounded (they add up to 100)."""
        out = {str(c): 100 * a / self.polygon_area for c, a in self.area_by_class.items()}
        out["none"] = 100 * self.not_classified / self.polygon_area
        return out


def _grow(mask: np.ndarray) -> np.ndarray:
    """The mask grown by one cell in the 8 directions."""
    p = np.pad(mask, 1)
    out = np.zeros_like(mask)
    h, w = mask.shape
    for dy in (0, 1, 2):
        for dx in (0, 1, 2):
            out |= p[dy : dy + h, dx : dx + w]
    return out


def cell_weights(polygon, transform: Affine, shape: tuple[int, int]) -> np.ndarray:
    """Area (m²) of each cell of a (rows, cols) grid with `transform` that lies inside `polygon`."""
    if transform.b or transform.d or transform.e >= 0:
        raise ValueError(f"expected a north-up grid, got {transform}")
    cw, ch = transform.a, -transform.e
    inside_centre = geometry_mask([polygon], out_shape=shape, transform=transform, invert=True, all_touched=False)
    cut = _grow(geometry_mask([polygon.boundary], out_shape=shape, transform=transform, invert=True, all_touched=True))
    weights = np.where(inside_centre & ~cut, cw * ch, 0.0)

    rows, cols = np.nonzero(cut)
    if rows.size:
        shapely.prepare(polygon)
        x0, y0 = transform.c, transform.f
        for br, bc in set(zip((rows // BLOCK).tolist(), (cols // BLOCK).tolist())):
            sel = (rows // BLOCK == br) & (cols // BLOCK == bc)
            r, c = rows[sel], cols[sel]
            bx0, by1 = x0 + bc * BLOCK * cw, y0 - br * BLOCK * ch
            piece = shapely.clip_by_rect(polygon, bx0, by1 - BLOCK * ch, bx0 + BLOCK * cw, by1)
            if piece.is_empty:
                continue
            boxes = shapely.box(x0 + c * cw, y0 - (r + 1) * ch, x0 + (c + 1) * cw, y0 - r * ch)
            weights[r, c] = shapely.area(shapely.intersection(boxes, piece))
    return weights


def shares_for(polygon, data: np.ndarray, transform: Affine, nodata: int) -> HazardShares:
    """Exact hazard areas of `polygon` over the class grid `data` (whose top-left is at `transform`).

    Cells of the polygon outside `data` count as not classified.
    """
    total = polygon.area
    if total <= 0:
        raise ValueError("empty polygon")
    # Grid window around the polygon, one cell of margin; may extend past `data` (padded as nodata).
    inv = ~transform
    minx, miny, maxx, maxy = polygon.bounds
    c0, r0 = (int(np.floor(v)) - 1 for v in inv @ (minx, maxy))
    c1, r1 = (int(np.ceil(v)) + 1 for v in inv @ (maxx, miny))
    win_shape = (r1 - r0, c1 - c0)
    window = np.full(win_shape, nodata, dtype=data.dtype)
    sr0, sc0 = max(r0, 0), max(c0, 0)
    sr1, sc1 = min(r1, data.shape[0]), min(c1, data.shape[1])
    if sr1 > sr0 and sc1 > sc0:
        window[sr0 - r0 : sr1 - r0, sc0 - c0 : sc1 - c0] = data[sr0:sr1, sc0:sc1]
    return _shares(polygon, window, transform @ Affine.translation(c0, r0), nodata, total)


def shares_from_dataset(polygon, dataset, nodata: int) -> HazardShares:
    """As shares_for, reading only the polygon's window from an open rasterio dataset."""
    inv = ~dataset.transform
    minx, miny, maxx, maxy = polygon.bounds
    c0, r0 = (int(np.floor(v)) - 1 for v in inv @ (minx, maxy))
    c1, r1 = (int(np.ceil(v)) + 1 for v in inv @ (maxx, miny))
    win = Window(c0, r0, c1 - c0, r1 - r0)
    data = dataset.read(1, window=win, boundless=True, fill_value=nodata)
    return _shares(polygon, data, dataset.window_transform(win), nodata, polygon.area)


def _shares(polygon, data: np.ndarray, transform: Affine, nodata: int, total: float) -> HazardShares:
    unknown = set(np.unique(data).tolist()) - set(CLASSES) - {nodata}
    if unknown:
        raise ValueError(f"unexpected raster values {sorted(unknown)}")
    w = cell_weights(polygon, transform, data.shape)
    covered = float(w.sum())
    if abs(covered - total) > REL_TOL * total + 1e-6:
        raise ValueError(f"cell weights add up to {covered:.3f} m², the polygon is {total:.3f} m²")
    by_class = {c: float(w[data == c].sum()) for c in CLASSES}
    return HazardShares(area_by_class=by_class, not_classified=total - sum(by_class.values()), polygon_area=total)
