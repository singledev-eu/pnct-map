"""Fetch the inputs of the "future" slider (offline, into data/external/future/).

CHELSA's files are global (about 150-350 MB each); only the mainland window is read, with HTTP range requests, and
stored unchanged (same integers, scale and offset) as a small GeoTIFF. Eurostat's answer is stored as received.
fetch.json records every source URL, the fetch dates and Eurostat's own update date. Cached files are reused.

Usage: uv run python scripts/fetch_future.py [--refresh]
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import rasterio
from rasterio.windows import from_bounds

import future_config as cfg

UA = {"User-Agent": "pnct-map data pipeline (+https://pnct.singledev.eu)"}
ATTEMPTS = 4


def climate_path(key: str) -> Path:
    return cfg.CACHE / "climate" / key.rsplit("/", 1)[1]


def fetch_window(key: str) -> None:
    out = climate_path(key)
    tmp = out.with_suffix(".part")
    for attempt in range(1, ATTEMPTS + 1):
        try:
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="60"), rasterio.open(f"/vsicurl/{cfg.CHELSA}/{key}") as src:
                window = from_bounds(*cfg.WINDOW, src.transform).round_offsets().round_lengths()
                data = src.read(1, window=window)
                profile = {"driver": "GTiff", "dtype": data.dtype, "count": 1, "height": data.shape[0], "width": data.shape[1], "crs": src.crs, "transform": src.window_transform(window), "nodata": src.nodata, "compress": "deflate"}
                scales, offsets = src.scales, src.offsets
            with rasterio.open(tmp, "w", **profile) as dst:
                dst.write(data, 1)
                dst.scales, dst.offsets = scales, offsets
            tmp.replace(out)
            return
        except rasterio.errors.RasterioIOError as e:
            if attempt == ATTEMPTS:
                raise SystemExit(f"{key}: {e}") from e
            time.sleep(2**attempt)


def fetch_population(regions: list[str]) -> dict:
    url = cfg.POPULATION_API + "".join(f"&geo={r}" for r in regions) + "".join(f"&time={y}" for y in cfg.YEARS)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
        data = json.loads(r.read())
    if not data.get("value"):
        raise SystemExit(f"Eurostat sent no values: {json.dumps(data)[:300]}")
    (cfg.CACHE / "population.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return {"url": url, "updated": data["updated"][:10]}


def mainland_regions() -> list[str]:
    from build_future import municipalities  # CAOP's NUTS 3 code per municipality

    return sorted({m["region"] for m in municipalities().values()})


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true")
    refresh = ap.parse_args().refresh
    (cfg.CACHE / "climate").mkdir(parents=True, exist_ok=True)
    keys = [k for k in cfg.climate_keys() if refresh or not climate_path(k).exists()]
    print(f"climate: {len(keys)} of {len(cfg.climate_keys())} windows to fetch")
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(fetch_window, keys))
    record_path = cfg.CACHE / "fetch.json"
    record = json.loads(record_path.read_text(encoding="utf-8")) if record_path.exists() else {}
    today = dt.date.today().isoformat()
    if keys or "climate" not in record:
        record["climate"] = {"base": cfg.CHELSA, "keys": cfg.climate_keys(), "fetched": today}
    if refresh or "population" not in record or not (cfg.CACHE / "population.json").exists():
        record["population"] = fetch_population(mainland_regions()) | {"fetched": today}
    record_path.write_text(json.dumps(record, indent=1), encoding="utf-8")
    print(f"wrote {record_path}")


if __name__ == "__main__":
    main()
