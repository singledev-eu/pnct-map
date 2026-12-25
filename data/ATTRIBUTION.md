# Data attribution and licence status

Sources behind the committed data in `web/data/` and `data/processed/`. The site credits the boundaries, the basemap and the protected areas in the map attribution, the phone bottom-sheet credit and the About panel. The concelho card credits INE and the câmara websites in its own source lines. Every credit is shown in English or Portuguese with the UI language.

| Data | Provider | Edition | URL | Licence | Status |
|---|---|---|---|---|---|
| PNCT territories | IEFP | List dated 2026-02-04 (PDF) | https://www.iefp.pt/documents/10181/4287418/Territorios+PNCT_04-02-2026.pdf | Public administrative document | Used as published |
| Boundaries (CAOP 2025) | DGT, Direção-Geral do Território | CAOP 2025 Continente | https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). "Informação geográfica cedida pela Direção-Geral do Território." | Confirmed |
| Protected areas (RNAP) | ICNF, Instituto da Conservação da Natureza e das Florestas | Live service, fetched 2026-10-17 (layer 0 "RNAP - Limites", 56 areas) | https://sigservices.icnf.pt/server/rest/services/BDG/RNAP/MapServer | **Not confirmed.** The service states only "Instituto da Conservação da Natureza e das Florestas, IP" as copyright, with no reuse licence. | **Open: confirm with ICNF.** Can be dropped with one line in `scripts/protected_config.py` (`CATEGORIES["rnap"] = None`). |
| Natura 2000 | EEA, European Environment Agency | Natura 2000 (vector), version end 2024 (published 2025-12-01), fetched 2026-10-17 | https://sdi.eea.europa.eu/catalogue/srv/api/records/91357f39-7866-41ce-b447-43905c364ec8 (DOI 10.2909/91357f39-7866-41ce-b447-43905c364ec8) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Confirmed (catalogue record) |
| Population, ageing index (concelho card) | INE, Instituto Nacional de Estatística | Estimativas Anuais da População Residente 2025 (0012917, 0012909; INE update 2026-06-22) and Censos 2011/2021 (0011609) | https://www.ine.pt/ine/json_indicador/ (fetched by `scripts/fetch_ine.py`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with the source identified (INE publications catalogue 2026) | Confirmed |
| Housing and income (concelho card v2) | INE (sales: Estatísticas de preços da habitação ao nível local; income: Estatísticas do Rendimento ao nível local, AT data; earnings: MTSSS/GEP Quadros de Pessoal) | 0012255 (2025), 0012748 (2024), 0012656 (2024) | https://www.ine.pt/ine/json_indicador/ (fetched by `scripts/fetch_ine.py`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Confirmed (dados.gov.pt lists each as cc-by) |
| Câmara contacts and PDM links (concelho card) | Each câmara municipal's website | Checked by hand; date per row (`as_of`) in `data/contacts/camaras.csv` | The câmara websites | Generic institutional contacts published by public bodies, no personal data; links only | Curated |
| Concelho seats and district capitals (map labels) | OpenStreetMap contributors | `admin_centre` of each municipality (admin_level=7), Overpass API, fetched 2026-11-02 (`data/external/osm/fetch.json`); matched to CAOP 2025 | https://www.openstreetmap.org/copyright | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); `web/data/cities.json` is a derived database under ODbL | Confirmed (credited by the existing "© OpenStreetMap contributors" line) |
| Wildfire hazard (land check) | ICNF, Instituto da Conservação da Natureza e das Florestas | Carta de perigosidade de incêndio rural (cariz estrutural) 2020–2030, GeoTIFF 25 m (SRUP record 2022-03-28), fetched 2026-11-15, SHA-256 `4bb7f921…780a8011` | https://geocatalogo.icnf.pt/dados/perigosidade_estrutural_2020_2030.zip (catalogue: https://geocatalogo.icnf.pt/catalogo_tema5.html) | ICNF geoCATÁLOGO terms: open data, free reuse; the source must be cited as "ICNF, [layer], [download URL], [download date]" | Confirmed (geoCATÁLOGO "Condições de utilização"). Shown as a hazard classification, not a building rule. |
| Nearby services: facilities (health centres, supermarkets, schools, pharmacies, stations) and the road graph | OpenStreetMap contributors | Geofabrik Portugal extract `portugal-261125.osm.pbf` (data up to 2026-11-25), SHA-256 `ad86a158…f81952` | https://download.geofabrik.de/europe/portugal.html | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); `web/data/services.json` and the grid are derived databases under ODbL | Confirmed (credited by the existing "© OpenStreetMap contributors" line, and in the block's source line) |
| Nearby services: SNS emergency services | SNS (ACSS / DE-SNS), Portal da Transparência do SNS | "Caracterização das Valências de Urgência", data period May 2023, exported 2026-11-26; positions from OSM, hand-checked (`data/services/sns_urgencias.csv`) | https://transparencia.sns.gov.pt/explore/dataset/caracterizacao-das-valencias-de-urgencia/ | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) per the ACSS record on dados.gov.pt (`caracterizacao-das-valencias-de-urgencia-1`); the DE-SNS record of the same export says "notspecified" | Confirmed via dados.gov.pt (ACSS). Worth a one-line confirmation from SPMS/ACSS if the portal adds its own licence field. |
| Basemap | OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors | Live tiles | https://openfreemap.org | ODbL (OSM data) | Confirmed |

## Protected areas: how the sources plug in

`scripts/protected_config.py` maps each category (`rnap`, `natura`) to one source. To swap a source, point the category at another entry of `SOURCES`. To drop a category, set it to `None`, run `uv run make protected`, and the overlay, the shares, the legend toggle and the credits all follow.

- `natura-icnf` (ICNF `BDG/RN2000`, layers ZPE and SIC) is ready as a drop-in alternative to `natura-eea`, under the same unconfirmed ICNF terms as RNAP.
- Each fetch records the source URL, licence and UTC fetch time in `data/external/protected/<source>/fetch.json` (not committed). The build copies these into the per-field `meta` of `web/data/protection.json` and into `web/data/protected.meta.json`.
- `protected.meta.json` also carries each category's Portuguese display labels (source title, "as of", licence, Natura designations), from `PtLabels` in `protected_config.py`.
- The EEA GeoPackage (1.36 GB, EU-wide) is pinned by SHA-256 `fc947b01…964f42` in `protected_config.py`. The ICNF service is live and has no version, so its "as of" date is the fetch date.

## Concelho card: population and contacts

`scripts/concelhos_config.py` lists the INE indicators. `make concelhos-fetch` caches the raw responses and a `fetch.json` (URL, period, INE update date, fetch time) in the gitignored `data/external/ine/`; `make concelhos` builds `data/concelhos.json` and `web/data/concelhos.json`, with this meta per field.

- The population change compares two Census counts (2011 and 2021), never an annual estimate with a Census: since 2021 the estimates are administrative-based and differ from the Census by up to ±20% per municipality in the same year.
- The card's source line reads "INE, population estimates <year>, Censuses 2011/2021 · CC BY 4.0" (PT: "Fonte: INE, estimativas da população <year>, Censos 2011/2021 · CC BY 4.0").


## Land check

`scripts/landcheck_config.py` holds the land check's sources (docs/land-check/DATA.md has the Phase 0 findings). v1 builds only the wildfire hazard. REN (DGT SRUP) and fixed broadband (ANACOM) are listed as blocked, with the reasons. The land check panel cites the hazard in ICNF's required form: layer, download URL and download date (`fetched` in `web/data/landcheck.meta.json`).

## Paid parish report: commercial reuse (checked 2026-12-06)

The paid PDF (docs/reports/paid-report-phase0.md) redistributes derived data commercially. What the 2026-12-06 check added:

- **CAOP (DGT):** the CAOP page and DGT's "Condições de utilização" state no reuse licence today (data "disponibilizados sem custos"; footer "Todos os direitos reservados"). dados.gov.pt's terms make CC BY 4.0 the default for State bodies' uploads. The CC BY 4.0 status above stands for the free site, but **re-confirm it from the CAOP 2025 metadata record (or in writing from DGT) before selling**.
- **ICNF geoCATÁLOGO:** "gratuita e em regime de dados abertos (open data)", "podendo ser utilizada livremente", with the mandatory citation "ICNF, [camada], [URL], [data do descarregamento]". No non-commercial clause; "salvo indicação expressa em contrário" and ICNF may restrict use later. The report prints the citation in that form.
- **EEA:** legal notice (modified 2026-07-02): materials under CC BY, "for commercial or non-commercial purposes", with the EEA acknowledged in each copy.
- **INE:** the Catálogo de Publicações 2026 says statistical information may be used under CC BY 4.0 with the source identified (the reuse page itself was in maintenance on the day).
- **OpenStreetMap:** a PDF is "usually" a Produced Work (OSMF Produced Work guideline); print the credit with the full URL https://www.openstreetmap.org/copyright and say the data is under the ODbL. The derived database behind the drive times is already public (`web/data/services.json`, ODbL).
- **OpenFreeMap:** ToS of 2026-11-24 allows commercial use but forbids automated collection beyond offline downloads of 3,000 tiles / 50 MB. The report's maps are therefore drawn from CAOP alone, with no basemap tiles.
- **RNAP:** the ICNF service still states no licence. It stays out of the paid report.

## The next 30 years (checked 2026-12-24)

- **CHELSA V2.1** (Karger et al., WSL), doi 10.16904/envidat.228.v2.1: CC0 1.0 on its EnviDat record. Credited anyway, in the section and in About.
- **Eurostat EUROPOP2025** (`proj_25rp5`), doi 10.2908/PROJ_25RP5: reuse for commercial or non-commercial purposes is authorised if the source is acknowledged ([copyright notice](https://ec.europa.eu/eurostat/web/main/help/copyright-notice)). The figures are shown unchanged; the percentage change is computed by this site.

## Mining and energy (checked 2026-12-25)

- **DGEG** (Direção-Geral de Energia e Geologia): "Concessões Mineiras", "Prospeção e Pesquisa de Depósitos Minerais", "Centrais Eólicas", "Centrais Solares". CC BY 4.0, stated in each service's capabilities ("Licença utilização: CC BY 4.0") and on dados.gov.pt; `scripts/fetch_energy.py` stops if that text changes. The site counts and measures them per parish, and the credit in the section and in About says so.
- The services also name technical directors and holders. Those fields are never stored.
