"""Fetch DGEG's mining, wind and solar registers (offline, into data/external/dgeg/).

Each service is asked for its capabilities (the licence must still be CC BY 4.0), the number of features, then all of them;
a different count stops the fetch. Only the fields in energy_config.py are stored. fetch.json records URLs, counts and dates.

Usage: uv run python scripts/fetch_energy.py [--refresh]
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import time
import urllib.parse
import urllib.request

import energy_config as cfg

UA = {"User-Agent": "pnct-map data pipeline (+https://pnct.singledev.eu)"}


def url(s: cfg.Source, request: str, **params: str) -> str:
    return f"{cfg.SERVICES}/{s.service}/MapServer/WFSServer?" + urllib.parse.urlencode({"service": "WFS", "version": "2.0.0", "request": request, **params})


def get(address: str) -> str:
    for attempt in range(1, 5):
        try:
            with urllib.request.urlopen(urllib.request.Request(address, headers=UA), timeout=120) as r:
                return r.read().decode("utf-8")
        except OSError as e:
            if attempt == 4:
                raise SystemExit(f"{address}: {e}") from e
            time.sleep(2**attempt)
    raise AssertionError


def check_licence(capabilities: str, name: str) -> None:
    fees = re.search(r"<(?:\w+:)?Fees>(.*?)</", capabilities, re.S)
    if not fees or "CC BY 4.0" not in fees[1]:
        raise SystemExit(f"{name}: the service no longer states CC BY 4.0, but: {fees[1].strip()[:200] if fees else 'nothing'}")


def keep(collection: dict, fields: tuple[str, ...], name: str) -> dict:
    """Geometry and the listed fields only; a renamed field stops the fetch."""
    out = []
    for f in collection["features"]:
        missing = [k for k in fields if k not in f["properties"]]
        if missing:
            raise SystemExit(f"{name}: missing fields {missing}")
        out.append({"type": "Feature", "geometry": f["geometry"], "properties": {k: f["properties"][k] for k in fields}})
    return {"type": "FeatureCollection", "features": out}


def fetch(s: cfg.Source) -> dict:
    check_licence(get(url(s, "GetCapabilities")), s.key)
    hits = re.search(r'numberMatched="(\d+)"', get(url(s, "GetFeature", typeNames=s.type_name, resultType="hits")))
    address = url(s, "GetFeature", typeNames=s.type_name, outputFormat="GEOJSON", srsName="urn:ogc:def:crs:EPSG::4326")
    data = keep(json.loads(get(address)), s.fields, s.key)
    if not hits or int(hits[1]) != len(data["features"]):
        raise SystemExit(f"{s.key}: {len(data['features'])} features received, {hits[1] if hits else '?'} announced")
    (cfg.CACHE / f"{s.key}.geojson").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return {"url": address, "features": len(data["features"]), "fetched": dt.date.today().isoformat()}


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--refresh", action="store_true")
    refresh = p.parse_args().refresh
    cfg.CACHE.mkdir(parents=True, exist_ok=True)
    log = cfg.CACHE / "fetch.json"
    if log.exists() and not refresh:
        print(f"cached: {log}")
        return
    result = {s.key: fetch(s) for s in cfg.SOURCES}
    log.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print({k: v["features"] for k, v in result.items()})


if __name__ == "__main__":
    main()
