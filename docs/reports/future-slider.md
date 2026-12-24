# The next 30 years: a slider per parish (2026-12-24)

A collapsed section in the parish panel, "The next 30 years" / "Os próximos 30 anos": a year slider (2025 to 2055), a choice of world emissions, three climate tiles for the parish and one population tile for its region.

## Sources

| | Climate | Population |
|---|---|---|
| Data | CHELSA V2.1 climatologies, 30" (about 1 km): `bio01` (mean temperature), `bio05` (mean daily maximum of the warmest month), `bio12` (precipitation) | Eurostat EUROPOP2025, `proj_25rp5`, 1 January, by NUTS 3 region |
| Link | [EnviDat](https://www.envidat.ch/dataset/chelsa-climatologies), doi 10.16904/envidat.228.v2.1 | doi [10.2908/PROJ_25RP5](https://doi.org/10.2908/PROJ_25RP5) |
| Licence | CC0 1.0 (EnviDat's record, read 2026-12-24) | Eurostat reuse policy: commercial and other reuse authorised, source acknowledged (read 2026-12-24) |
| Version | V.2.1, fetched 2026-12-24 | updated 2026-10-26, fetched 2026-12-24 |
| Range shown | lowest and highest of five models (GFDL-ESM4, IPSL-CM6A-LR, MPI-ESM1-2-HR, MRI-ESM2-0, UKESM1-0-LL) | lowest and highest of the baseline and five sensitivity variants |

## What is shown, and what is not

- **Climate is a 30-year average**, 2011–2040 or 2041–2070. Nothing is interpolated: the tiles change once, between 2040 and 2045, and the text says so.
- **SSP2-4.5 is missing** because CHELSA does not publish it. The default is SSP3-7.0; the viewer sees which one is chosen.
- **Population is the region's.** We found no official projection per parish or concelho. Splitting the region's figure over parishes would be our own estimate, so it isn't done.
- **The change in °C and %** is computed from the rounded values shown, so a reader can check it.
- **Not covered:** heat waves, drought, floods, wildfire, sea level. The section says so.
- **The warning** "Not a forecast" is above the slider, always visible while the section is open.

## Pipeline

`make future-fetch` / `make future`: `future_config.py` → `fetch_future.py` → `build_future.py`. The rasters are global (150–350 MB each, 93 files); only the mainland window is read by HTTP range, 9 s in total. A parish value is the area-weighted mean of its cells (each cell cut into 10 × 10); sea cells are left out. A missing input, another grid, an implausible value or a parish mostly without data stops the build.

Output: `web/data/future.json` (806 KB, 234 KB gzipped, loaded when the section is first opened) and `web/data/future.meta.json` (bundled: sources, dates, models).

## Checks

- pytest: weights, sea cells, statistics, JSON-stat order, gaps; every parish has all 54 values; every model is warmer in 2041–2070 than in 1981–2010 for every parish.
- Vitest: the list order, both languages, every parish × scenario has the median inside the range.
- Playwright: `future.spec.ts` (lazy load, warning above the numbers, slider by keyboard, scenario, Portuguese on a phone, failed download).

## Open

- Eurostat's "no migration" variant still grows in some regions until 2030. That is how Eurostat publishes it; nothing was changed.
- CHELSA's own validation for the Portuguese coast was not looked up. Fog and sea breeze are below its resolution.
