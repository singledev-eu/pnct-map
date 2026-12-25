CAOP_URL := https://geo2.dgterritorio.gov.pt/caop/CAOP_Continente_2025-gpkg.zip
CAOP_SHA256 := 87cd67f4b1fbadf23d9324e6fb231ff05531e4db347af36ccc7c6cbabe3ecd1d
CAOP_ZIP := data/external/CAOP_Continente_2025-gpkg.zip
CAOP_GPKG := data/external/CAOP_Continente_2025-gpkg/Continente_CAOP2025.gpkg
PNCT_URL := https://www.iefp.pt/documents/10181/4287418/Territorios+PNCT_04-02-2026.pdf
PNCT_SHA256 := c286ef77c16321e8c5124eeb92f8d3f0565dbe302787817a91fe526653e7cffc
PNCT_PDF := data/raw/territorios-pnct-2026-02-04.pdf
PY := uv run python

.PHONY: all download parse match geo web-data shapes outline protected-fetch protected concelhos-fetch concelhos cities-fetch cities landcheck-fetch landcheck services-fetch services future-fetch future energy-fetch energy reports insights-fetch insights test web e2e clean

all: web-data shapes outline protected concelhos cities landcheck services test

download: $(CAOP_GPKG) $(PNCT_PDF)

$(PNCT_PDF):
	mkdir -p data/raw
	curl -sSfL -o $@.part "$(PNCT_URL)"
	echo "$(PNCT_SHA256)  $@.part" | shasum -a 256 -c -
	mv $@.part $@

$(CAOP_ZIP):
	mkdir -p data/external
	curl -sSfL -o $@.part $(CAOP_URL)
	echo "$(CAOP_SHA256)  $@.part" | shasum -a 256 -c -
	mv $@.part $@

$(CAOP_GPKG): $(CAOP_ZIP)
	unzip -oq $< -d $(dir $@)
	touch $@

parse: data/interim/pnct_raw.csv
data/interim/pnct_raw.csv: scripts/parse_pdf.py $(PNCT_PDF)
	$(PY) scripts/parse_pdf.py

match: data/processed/pnct_parishes.csv
data/processed/pnct_parishes.csv: scripts/build_parishes.py data/interim/pnct_raw.csv data/overrides.csv $(CAOP_GPKG)
	$(PY) scripts/build_parishes.py

geo: data/processed/parishes_all.geojson
data/processed/parishes_all.geojson: scripts/build_geo.py scripts/pnct_status.py data/pnct_status.csv data/processed/pnct_parishes.csv $(CAOP_GPKG)
	$(PY) scripts/build_geo.py

web-data: web/data/pnct.topo.json
web/data/pnct.topo.json: scripts/build_topo.py scripts/pnct_status.py data/pnct_status.csv data/processed/parishes_all.geojson
	$(PY) scripts/build_topo.py

shapes: web/data/shapes.json
web/data/shapes.json: scripts/build_shapes.py scripts/polyline.py data/processed/pnct_parishes.csv $(CAOP_GPKG)
	$(PY) scripts/build_shapes.py

outline: web/data/outline.json
web/data/outline.json: scripts/build_outline.py $(CAOP_GPKG)
	$(PY) scripts/build_outline.py

# Protected areas (RNAP, Natura 2000): sources in scripts/protected_config.py. The fetch caches
# the downloads in data/external/protected/ and is re-run explicitly (`make protected-fetch`,
# REFRESH=1 to download file sources again); `make protected` fetches only what is missing.
PROTECTED_FETCHED := data/external/protected/.fetched
protected-fetch:
	$(PY) scripts/fetch_protected.py $(if $(REFRESH),--refresh)
	touch $(PROTECTED_FETCHED)

$(PROTECTED_FETCHED): scripts/protected_config.py scripts/fetch_protected.py
	$(PY) scripts/fetch_protected.py
	touch $@

protected: web/data/protection.json
web/data/protection.json: scripts/build_protected.py scripts/protected_config.py $(PROTECTED_FETCHED) data/processed/parishes_all.geojson $(CAOP_GPKG)
	$(PY) scripts/build_protected.py

# Concelho card: INE population indicators (scripts/concelhos_config.py) and the curated câmara
# contacts (data/contacts/camaras.csv). `make concelhos-fetch` re-downloads (REFRESH=1 to replace the
# cache, e.g. for next year's estimates); `make concelhos` fetches only what is missing.
INE_FETCHED := data/external/ine/fetch.json
concelhos-fetch:
	$(PY) scripts/fetch_ine.py $(if $(REFRESH),--refresh)

$(INE_FETCHED): scripts/concelhos_config.py scripts/fetch_ine.py
	$(PY) scripts/fetch_ine.py

concelhos: web/data/concelhos.json
web/data/concelhos.json: scripts/build_concelhos.py scripts/concelhos_config.py scripts/validate_contacts.py $(INE_FETCHED) data/contacts/camaras.csv $(CAOP_GPKG)
	$(PY) scripts/build_concelhos.py

test:
	uv run pytest -q

web: web-data shapes outline protected concelhos cities landcheck services
	cd web && npm ci && npm test && npm run build

e2e: web-data shapes outline protected concelhos cities landcheck services
	cd web && npm ci && npm run test:e2e

CITIES_FETCHED := data/external/osm/fetch.json
cities-fetch:
	$(PY) scripts/fetch_cities.py $(if $(REFRESH),--refresh)

$(CITIES_FETCHED):
	$(PY) scripts/fetch_cities.py

cities: web/data/cities.json
web/data/cities.json: scripts/build_cities.py $(CITIES_FETCHED) $(CAOP_GPKG)
	$(PY) scripts/build_cities.py

# Land check (docs/land-check/): the ICNF wildfire hazard GeoTIFF (scripts/landcheck_config.py, SHA-256
# pinned) -> web/public/landcheck/ (gitignored: the overlay tiles and the lookup grid chunks, served by
# Cloudflare Pages) and web/data/landcheck.meta.json (committed). `make landcheck-fetch` re-downloads.
LANDCHECK_FETCHED := data/external/landcheck/hazard/fetch.json
landcheck-fetch:
	$(PY) scripts/fetch_landcheck.py --refresh

$(LANDCHECK_FETCHED): scripts/landcheck_config.py scripts/fetch_landcheck.py
	$(PY) scripts/fetch_landcheck.py

# The stamp lives next to the gitignored outputs, so a fresh clone (committed meta, no files) rebuilds.
LANDCHECK_BUILT := web/public/landcheck/.built
landcheck: $(LANDCHECK_BUILT)
$(LANDCHECK_BUILT): scripts/build_hazard.py scripts/landcheck_config.py $(LANDCHECK_FETCHED) $(CAOP_GPKG)
	$(PY) scripts/build_hazard.py
	touch $@

# Nearby services (docs/nearby-services/): OSM facilities (Geofabrik extract, SHA-256 pinned) and the SNS
# emergency list (data/services/sns_urgencias.csv, hand-checked), drive times on a car graph built in Python
# (scripts/services_graph.py) -> web/data/services.json (committed, lazy), web/data/services.meta.json
# (committed) and the land check grid in web/public/services/ (gitignored). `make services-fetch` re-downloads.
SERVICES_FETCHED := data/external/services/fetch.json
services-fetch:
	$(PY) scripts/fetch_services.py --refresh

$(SERVICES_FETCHED): scripts/services_config.py scripts/fetch_services.py
	$(PY) scripts/fetch_services.py

SERVICES_BUILT := web/public/services/.built
services: $(SERVICES_BUILT)
$(SERVICES_BUILT): scripts/build_services.py scripts/services_graph.py scripts/services_config.py data/services/sns_urgencias.csv web/data/cities.json $(SERVICES_FETCHED) $(CAOP_GPKG)
	$(PY) scripts/build_services.py
	touch $@

# "The next 30 years" (docs/reports/future-slider.md): the mainland window of 93 CHELSA climate rasters and Eurostat's
# regional population projections -> web/data/future.json (lazy) and web/data/future.meta.json, both committed.
FUTURE_FETCHED := data/external/future/fetch.json
future-fetch:
	$(PY) scripts/fetch_future.py --refresh

$(FUTURE_FETCHED): scripts/future_config.py scripts/fetch_future.py $(CAOP_GPKG)
	$(PY) scripts/fetch_future.py

future: web/data/future.json
web/data/future.json: scripts/build_future.py scripts/future_config.py $(FUTURE_FETCHED) $(CAOP_GPKG)
	$(PY) scripts/build_future.py

# "Mining and energy" (docs/reports/mining-energy.md): DGEG's registers -> web/data/energy.json (lazy) and
# web/data/energy.meta.json, both committed.
ENERGY_FETCHED := data/external/dgeg/fetch.json
energy-fetch:
	$(PY) scripts/fetch_energy.py --refresh

$(ENERGY_FETCHED): scripts/energy_config.py scripts/fetch_energy.py
	$(PY) scripts/fetch_energy.py

energy: web/data/energy.json
web/data/energy.json: scripts/build_energy.py scripts/energy_config.py $(ENERGY_FETCHED) data/processed/parishes_all.geojson
	$(PY) scripts/build_energy.py

# Hand-maintained data is never under a clean target: data/contacts/ (tracked) and data/manual/
# (local working files) stay; tests/test_clean.py checks the recipe. The legacy location of the
# contact candidates, data/interim/contacts/, makes clean refuse until they are moved.
clean:
	@if [ -d data/interim/contacts ] && [ -n "$$(ls -A data/interim/contacts)" ]; then \
	  echo "make clean: data/interim/contacts/ holds hand-made files; move them to data/manual/contacts/ first" >&2; exit 1; fi
	rm -rf data/interim data/processed web/data

# PNCT Insights (insights/README.md): data posts drafted to Telegram. `insights` fetches what is missing,
# rebuilds the prepared tables (sanity-checked) and renders every ready card into insights/out/.
insights-fetch:
	$(PY) -m insights fetch $(if $(REFRESH),--refresh)

insights: $(CAOP_GPKG)
	$(PY) -m insights fetch
	$(PY) -m insights prepare
	$(PY) -m insights render --all

# Paid parish reports, Phase 0 (docs/reports/paid-report-phase0.md): one PDF per parish and language into the
# gitignored data/reports/<version>/, from the committed site data, CAOP and the ICNF hazard GeoTIFF. Not part
# of `all`. ONLY=050520,160209 renders some parishes, LIMIT=N the first N, JOBS=N sets the workers. Nothing is
# uploaded: the PDFs go to a private R2 bucket by hand and never into web/public/ or web/data/.
reports: $(CAOP_GPKG)
	$(PY) scripts/build_reports.py $(if $(ONLY),--only $(ONLY)) $(if $(LIMIT),--limit $(LIMIT)) $(if $(JOBS),--jobs $(JOBS))
