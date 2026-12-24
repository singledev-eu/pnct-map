"""Build the "future" slider data: climate per parish (CHELSA) and population per NUTS 3 region (Eurostat).

Inputs:  data/external/future/ (scripts/fetch_future.py), CAOP 2025 (municipality -> NUTS 3),
         data/processed/parishes_all.geojson
Outputs: web/data/future.json       lazy: the numbers
         web/data/future.meta.json  bundled: sources, licences, dates, models, scenarios

future.json:
  order      what the flat climate lists hold: [variable][period][scenario][stat]; integers in the variable's `scale`
  parishes   {dicofre: {ref: [variable], next: [flat]}}
  regions    {NUTS 3 code: {name, pop: {projection: [value per year]}}}
  concelhos  {dico: NUTS 3 code}

A parish value is the area-weighted average of the 30" cells it covers. For each model it is rounded only after the
statistics: median, lowest and highest of the five models. A missing input stops the build: nothing is filled in.

Usage: uv run python scripts/build_future.py
"""

from __future__ import annotations

import json
from functools import cache

import numpy as np
import pyogrio
import rasterio
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.sparse import csr_matrix

import future_config as cfg
from fetch_future import climate_path

CAOP = cfg.ROOT / "data/external/CAOP_Continente_2025-gpkg"
PARISHES = cfg.ROOT / "data/processed/parishes_all.geojson"
SUPERSAMPLE = 10  # each 30" cell is cut into 10 x 10 to weigh it by the part inside the parish


@cache
def municipalities() -> dict[str, dict]:
    """{dico: {region, name}}: Eurostat writes CAOP's NUTS 3 code with the country in front (191 -> PT191)."""
    gpkg = next(CAOP.rglob("*.gpkg"))
    df = pyogrio.read_dataframe(gpkg, layer="cont_municipios", read_geometry=False)
    return {r.dtmn: {"region": f"PT{r.nuts3_cod}", "name": r.nuts3} for r in df.itertuples()}


def cell_weights(shapes: list[dict], transform: Affine, shape: tuple[int, int], k: int = SUPERSAMPLE) -> csr_matrix:
    """(parish x cell) weights; each row sums to 1. A parish that catches no sub-cell stops the build."""
    fine = transform @ Affine.scale(1 / k)
    owner = rasterize([(s, i + 1) for i, s in enumerate(shapes)], out_shape=(shape[0] * k, shape[1] * k), transform=fine, fill=0, dtype="int32")
    rows, cols = np.nonzero(owner)
    cells = (rows // k) * shape[1] + cols // k
    m = csr_matrix((np.ones(len(rows)), (owner[rows, cols] - 1, cells)), shape=(len(shapes), shape[0] * shape[1]))
    m.sum_duplicates()
    totals = np.asarray(m.sum(axis=1)).ravel()
    if (totals == 0).any():
        raise SystemExit(f"no climate cell for parish rows {np.flatnonzero(totals == 0).tolist()}")
    return csr_matrix(m.multiply(1 / totals[:, None]))


def parish_means(weights: csr_matrix, values: np.ndarray, valid: np.ndarray) -> np.ndarray:
    """Weighted mean per parish; cells without data (open sea) are left out, never counted as zero."""
    covered = weights @ valid.ravel().astype(float)
    if (covered < 0.5).any():
        raise SystemExit(f"over half the area has no climate data: rows {np.flatnonzero(covered < 0.5).tolist()}")
    return (weights @ np.where(valid, values, 0).ravel()) / covered


def read(key: str) -> tuple[np.ndarray, np.ndarray, Affine]:
    with rasterio.open(climate_path(key)) as r:
        raw = r.read(1)
        return raw * r.scales[0] + r.offsets[0], raw != r.nodata, r.transform


def model_stats(per_model: np.ndarray) -> np.ndarray:
    """(models x parishes) -> (median, lowest, highest) x parishes."""
    return np.stack([np.median(per_model, axis=0), per_model.min(axis=0), per_model.max(axis=0)])


def climate(shapes: list[dict]) -> tuple[np.ndarray, np.ndarray]:
    """reference [variable, parish] and projected [variable, period, scenario, stat, parish]."""
    first, _, transform = read(cfg.climate_key(cfg.VARIABLES[0], cfg.REFERENCE))
    weights = cell_weights(shapes, transform, first.shape)

    def means(var: cfg.Variable, *rest: str) -> np.ndarray:
        key = cfg.climate_key(var, *rest)
        values, valid, t = read(key)
        if t != transform or values.shape != first.shape:
            raise SystemExit(f"{key}: another grid")
        out = parish_means(weights, values, valid)
        low, high = var.plausible
        if out.min() < low or out.max() > high:
            raise SystemExit(f"{key}: {out.min():.1f}..{out.max():.1f} {var.unit} is not plausible")
        return out

    ref = np.stack([means(v, cfg.REFERENCE) for v in cfg.VARIABLES])
    nxt = np.stack([[[model_stats(np.stack([means(v, p, m, s) for m in cfg.MODELS])) for s in cfg.SCENARIOS] for p in cfg.PERIODS] for v in cfg.VARIABLES])
    return ref, nxt


def population(data: dict, regions: set[str]) -> dict[str, dict[str, list[int]]]:
    """JSON-stat -> {region: {projection: [value per cfg.YEARS]}}; a gap stops the build."""
    index = {d: data["dimension"][d]["category"]["index"] for d in data["id"]}
    fixed = {"freq": "A", "sex": "T", "age": "TOTAL", "unit": "PER"}

    def value(**want: str) -> int:
        at = 0
        for d, size in zip(data["id"], data["size"], strict=True):
            at = at * size + index[d][(fixed | want)[d]]
        v = data["value"].get(str(at))
        if v is None:
            raise SystemExit(f"Eurostat has no value for {want}")
        return round(v)

    return {r: {p: [value(geo=r, projection=p, time=str(y)) for y in cfg.YEARS] for p in cfg.PROJECTIONS} for r in sorted(regions)}


def build() -> tuple[dict, dict]:
    features = json.loads(PARISHES.read_text(encoding="utf-8"))["features"]
    codes = [f["properties"]["dicofre"] for f in features]
    ref, nxt = climate([f["geometry"] for f in features])
    scale = np.array([10**v.decimals for v in cfg.VARIABLES])
    ref_i = np.rint(ref * scale[:, None]).astype(int)
    nxt_i = np.rint(nxt * scale[:, None, None, None, None]).astype(int)
    towns = municipalities()
    if missing := {c[:4] for c in codes} - set(towns):
        raise SystemExit(f"concelhos without a NUTS 3 region: {sorted(missing)}")
    raw = json.loads((cfg.CACHE / "population.json").read_text(encoding="utf-8"))
    pop = population(raw, {t["region"] for t in towns.values()})
    names = {t["region"]: t["name"] for t in towns.values()}
    data = {
        "order": ["variable", "period", "scenario", "stat"],
        "parishes": {c: {"ref": ref_i[:, i].tolist(), "next": nxt_i[..., i].ravel().tolist()} for i, c in enumerate(codes)},
        "regions": {r: {"name": names[r], "pop": pop[r]} for r in pop},
        "concelhos": {d: t["region"] for d, t in sorted(towns.items())},
    }
    record = json.loads((cfg.CACHE / "fetch.json").read_text(encoding="utf-8"))
    meta = {
        "years": cfg.YEARS,
        "climate": cfg.CLIMATE_SOURCE | {"fetched": record["climate"]["fetched"], "reference": cfg.REFERENCE, "periods": cfg.PERIODS, "models": cfg.MODELS, "scenarios": cfg.SCENARIOS, "stats": cfg.STATS, "variables": [{"id": v.id, "code": v.code, "unit": v.unit, "scale": 10**v.decimals} for v in cfg.VARIABLES]},
        "population": cfg.POPULATION_SOURCE | {"updated": record["population"]["updated"], "fetched": record["population"]["fetched"], "projections": list(cfg.PROJECTIONS)},
    }
    return data, meta


def main() -> None:
    data, meta = build()
    cfg.OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    cfg.META_OUT.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {cfg.OUT} ({cfg.OUT.stat().st_size / 1024:.0f} KB): {len(data['parishes'])} parishes, {len(data['regions'])} regions")


if __name__ == "__main__":
    main()
