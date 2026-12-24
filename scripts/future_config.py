"""Sources of the "future" slider: published climate and population projections, never our own estimates.

Climate:    CHELSA V2.1 (30 arc-seconds, about 1 km), 30-year averages: the 1981-2010 reference and, for 2011-2040 and
            2041-2070, five global climate models under three emission scenarios. A parish gets the average of the cells
            inside it. The five models give a median and a range; there is no value for a single year.
Population: Eurostat EUROPOP2025 (proj_25rp5), 1 January, per NUTS 3 region, every 5 years. There is no official
            projection per concelho or parish, so none is shown: the region's figure is shown as the region's.

Both are "what if" calculations under stated assumptions, not forecasts. The UI says so next to every number.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data/external/future"  # gitignored (data/external/)
OUT = ROOT / "web/data/future.json"
META_OUT = ROOT / "web/data/future.meta.json"

YEARS = [2025, 2030, 2035, 2040, 2045, 2050, 2055]  # the slider: Eurostat's own steps, no interpolation

# --- climate ---
CHELSA = "https://zhc-c.s3.cloud.switch.ch/chelsa02/chelsa/global/bioclim"
REFERENCE = "1981-2010"
PERIODS = ["2011-2040", "2041-2070"]
MODELS = ["GFDL-ESM4", "IPSL-CM6A-LR", "MPI-ESM1-2-HR", "MRI-ESM2-0", "UKESM1-0-LL"]
SCENARIOS = ["ssp126", "ssp370", "ssp585"]
WINDOW = (-9.7, 36.8, -6.0, 42.3)  # west, south, east, north: mainland Portugal
STATS = ["median", "min", "max"]


@dataclass(frozen=True)
class Variable:
    id: str
    code: str  # CHELSA's name
    unit: str
    decimals: int
    plausible: tuple[float, float]  # a parish outside this stops the build


VARIABLES = [
    Variable("tmean", "bio01", "°C", 1, (5, 24)),  # mean annual air temperature
    Variable("tmax", "bio05", "°C", 1, (18, 46)),  # mean daily maximum of the warmest month
    Variable("rain", "bio12", "mm", 0, (150, 4500)),  # annual precipitation
]

CLIMATE_SOURCE = {
    "title": "CHELSA V2.1, climatologies at high resolution for the earth's land surface areas",
    "authors": "Karger et al., WSL",
    "url": "https://www.envidat.ch/dataset/chelsa-climatologies",
    "doi": "10.16904/envidat.228.v2.1",
    "licence": "CC0 1.0",
    "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
}


def climate_key(var: Variable, period: str, model: str | None = None, scenario: str | None = None) -> str:
    """Path under CHELSA (and, with / replaced, the cache name)."""
    if period == REFERENCE:
        return f"{var.code}/{period}/CHELSA_{var.code}_{period}_V.2.1.tif"
    return f"{var.code}/{period}/{model}/{scenario}/CHELSA_{model.lower()}_{scenario}_{var.code}_{period}_V.2.1.tif"


def climate_keys() -> list[str]:
    return [climate_key(v, REFERENCE) for v in VARIABLES] + [climate_key(v, p, m, s) for v in VARIABLES for p in PERIODS for m in MODELS for s in SCENARIOS]


# --- population ---
DATASET = "proj_25rp5"
PROJECTIONS = {"BSL": "baseline", "LFRT": "lower fertility", "LMRT": "lower mortality", "HMIGR": "higher migration", "LMIGR": "lower migration", "NMIGR": "no migration"}
POPULATION_API = f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{DATASET}?format=JSON&lang=en&sex=T&age=TOTAL"
POPULATION_SOURCE = {
    "title": "EUROPOP2025, population on 1 January by NUTS 3 region (proj_25rp5)",
    "authors": "Eurostat",
    "url": "https://doi.org/10.2908/PROJ_25RP5",
    "doi": "10.2908/PROJ_25RP5",
    "licence": "Eurostat reuse policy: reuse authorised, source acknowledged",
    "licence_url": "https://ec.europa.eu/eurostat/web/main/help/copyright-notice",
}
