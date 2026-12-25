# Roadmap

Live at https://pnct.singledev.eu · repo https://github.com/singledev-eu/pnct-map · last updated 2026-12-25.

## Done

| Date | What | Report |
|---|---|---|
| 2026-10-11 | Data pipeline: PNCT list (IEFP PDF, 2026-02-04) matched to CAOP 2025 parishes; 1,861 of 3,049 mainland parishes are PNCT | [phase1-pipeline](reports/phase1-pipeline.md) |
| 2026-10-11 | Static map: MapLibre, TopoJSON parishes and concelhos, search, district filter, parish/concelho panel, URL state | [phase2-map](reports/phase2-map.md) |
| 2026-10-11 | Idealista property-search links per PNCT parish, from full-resolution shapes (`shapes.json`); municipality link for whole-PNCT concelhos | [phase3-idealista-links](reports/phase3-idealista-links.md) |
| 2026-10-12 | Initial load performance: parishes drawn on `style.load` instead of `load`, TopoJSON preloaded, quantization 1.2e5. Throttled phone profile: 12.8 s → 7.2 s | [perf-initial-load](reports/perf-initial-load.md) |
| 2026-10-12 | Deploy to Cloudflare Pages at pnct.singledev.eu: content-hashed data files, `_headers` (immutable assets, CSP, security headers), OG tags, robots/sitemap | [deploy-cloudflare](reports/deploy-cloudflare.md) |
| 2026-10-12 | GitHub publish: repo cleanup, one-time history rewrite (36 MB → 9.9 MB), MIT licence, `main` protected, Dependabot alerts | [github-publish](reports/github-publish.md) |
| 2026-10-12 | Focus mode ("Only PNCT"): hides everything outside PNCT territory, with no hover, clicks or search results there; `focus=1` in the URL | [focus-mode](reports/focus-mode.md) |
| 2026-10-12 | Mobile attribution: compact ⓘ on phones, kept clear of the legend; bottom-sheet credit with all four linked credits | [mobile-attribution](reports/mobile-attribution.md) |
| 2026-10-14 | Zoom levels (concelhos at country zoom, parishes inside, cross-fade) and camera limits (dynamic min zoom, maxBounds). Released as 0.2.0 | [zoom-levels](reports/zoom-levels.md) |
| 2026-10-14 | Phone polish: collapsible phone legend; Latin-only basemap labels, so no Arabic/Tifinagh glyph requests (full idle 12.0 → 10.1 s). Released as 0.2.1 | [phone-polish](reports/phone-polish.md) |
| 2026-10-14 | Camera centre kept over Portugal at every zoom, and every zoom-out ends at the exact country view. Released as 0.2.2 | [camera-center](reports/camera-center.md), [camera-min-zoom-slack](reports/camera-min-zoom-slack.md) |
| 2026-10-15 | Shape-aware camera: the centre of the visible map stays inside a mainland outline (2 km past the Spanish border, 20 km at sea) instead of a rectangle that reached Andalusia and Galicia. Released as 0.2.3 | [shape-aware-camera](reports/shape-aware-camera.md) |
| 2026-10-15 | Automatic dark theme from `prefers-color-scheme`: OpenFreeMap dark basemap, dark UI tokens and map palette, live switch that keeps the view, selection and focus. Released as 0.3.0 | [dark-theme](reports/dark-theme.md) |
| 2026-10-15 | No console warnings on a light load: positron's road-shield filters get a `ref_length` fallback through `basemapStyle()`. Released as 0.3.1 | [release-0.3.1](reports/release-0.3.1.md) |
| 2026-10-17 | Protected-areas overlay v1: RNAP (ICNF) and Natura 2000 (EEA end 2024) toggles, the share under protection in every parish/concelho panel, pluggable offline sources. Released as 0.4.0 | [protected-areas](reports/protected-areas.md), [delta](reports/protected-areas-delta.md), [release](reports/release-0.4.0.md) |
| 2026-10-18 | Protection polish: a "?" explainer by the legend's Nature protection heading (what "protected" means for buying land; popover on desktop, bottom sheet on phones), the RNAP and Natura 2000 layers faded out at country zoom (full at the parish level) with a "Zoom in" hint, and a README screenshot of the overlays (`npm run shots:readme`). Released as 0.4.1 | [0.4.1-report](reports/0.4.1-report.md), [release](reports/0.4.1-release.md) |
| 2026-10-18 | Screenshot scripts: the "settled" wait in `theme_shots.mjs` and `protected_shots.mjs` returned at once (a Promise predicate in `waitForFunction`); a shared `scripts/settled.mjs` now polls until the map is settled. Not released (tooling only) | [protected-shots-wait](reports/protected-shots-wait.md) |
| 2026-10-18 | Concelho data card: population block (INE estimates 2025, Census 2011→2021 change, density, ageing ratio) for all 278 concelhos and câmara contacts (website, mailbox, phone, urbanism page, PDM link with in-force/unclear status) for the 185 PNCT concelhos, curated by kiro-cli and reviewed; phone sheet drag handle. Released as 0.5.0 | [phase1](reports/concelho-card-phase1.md), [phase2](reports/concelho-card-phase2.md), [pdm-status](reports/concelho-card-pdm-status.md), [release](reports/0.5.0-release.md) |
| 2026-10-19 | PT/EN language toggle (every UI string in European Portuguese, `?lang=`, basemap labels in the language) and Auto/Light/Dark theme selection with no flash on load, both in the legend header; iPhone Safari fix (no focus zoom, UI clear of the safe-area insets; also affected 0.5.0). Released as 0.6.0 | [i18n-theme](reports/0.6.0-i18n-theme.md), [review](reports/0.6.0-i18n-theme-review.md), [iOS Safari](reports/0.6.0-ios-safari.md), [release](reports/0.6.0-release.md) |
| 2026-11-02 | 3D drill-down selection: tilt, slabs coloured by eligibility with rims on top, hover pop-up, "3D" setting (off under reduced motion); every selection framed by its projected footprint; the search box follows the selection. Released as 0.7.0 | [3d-drilldown](reports/3d-drilldown.md), [fixes](reports/3d-drilldown-fixes.md), [flat fit](reports/3d-drilldown-flat-fit.md), [release](reports/0.7.0-release.md) |
| 2026-11-02 | Dependency updates (Dependabot alerts: vite, @vitest/mocker, Pillow, certifi), Dependabot version updates. Released as 0.7.1 | [deps](reports/0.7.1-deps.md) |
| 2026-11-03 | Dark-mode slab labels at AA contrast (deep slab tops, stronger dark veil), partly-PNCT concelho rims above the PNCT tops; protected areas drawn on the opaque slab top; water names and river lines readable in both themes; screenshot waits cover paint transitions; `make clean` spares hand-made contact data. Released as 0.7.2 | [01](reports/night/01-dark-slab-labels.md), [water](reports/0.7.2-water-labels.md), [01c](reports/night/01c-protected-on-slabs.md), [03](reports/night/03-tooling-fixes.md), [release](reports/0.7.2-release.md) |
| 2026-11-03 | "All" button back to the whole country; concelho seats and district capitals from OpenStreetMap, with edge pointers to off-screen towns; concelho card "Housing and income" (INE sale price per m², IRS income per taxpayer, monthly earnings) for all 278 concelhos; shortlist with a shareable link. Released as 0.8.0 | [01b](reports/night/01b-whole-country.md), [04](reports/night/04-main-cities.md), [07](reports/night/07-concelho-card-v2.md), [08](reports/night/08-shortlist.md), [release](reports/0.8.0-release.md) |
| 2026-11-09 | Visual polish: title chip and first-visit intro; dark-theme grey for non-PNCT areas and stronger parish borders; seat labels that hide on collision; opaque legend; stat tiles in the concelho card; solid selection outline with the rest dimmed; consistent controls. Released as 0.9.0 | [visual polish](reports/visual-polish.md) |
| 2026-11-15 | Land check v1: tap or click any point for PNCT, the ICNF wildfire hazard class (25 m cell) and the Idealista links, with a peek sheet on phones, a hazard overlay, keyboard and screen-reader support; REN and broadband not checked yet. Pi source watcher for its sources. Released as 0.10.0 | [land-check](reports/land-check.md), [crosshair](reports/land-check-crosshair.md), [simplify](reports/land-check-simplify.md), [Pi watcher](reports/pi-source-watcher.md), [release](reports/0.10.0-release.md) |
| 2026-11-16 | PNCT = the legal definition (Portaria 208/2017); 5 disputed parishes shown in their own style; PNCT Insights (Telegram drafts, Pi timer prepared); `/i/<id>` landing paths; optional Cloudflare Web Analytics. Released as 0.11.0 | [insights](reports/insights.md), [fixes](reports/insights-fixes.md), [legal alignment](reports/pnct-legal-alignment.md), [release](reports/0.11.0-release.md) |
| 2026-12-05 | Layer stack: a "Layers" button in the parish panel opens the parish as an exploded 3D stack of sheets (base, water, roads & rail, outline), with a flat grid under reduced motion; offscreen MapLibre renders clipped to the parish, no CSP change. Released as 0.13.0 | [layer-stack-spike](reports/layer-stack-spike.md) |
| 2026-12-08 | "Open in Google Maps (satellite)" links: a toolbar icon and the parish/concelho panels open the visible map's centre (panel/sheet and pitch accounted for), the land check opens its point at Google zoom 17; Google zoom = MapLibre zoom + 1, checked against Google. Released as 0.14.0 | [google-maps-link](reports/google-maps-link.md) |
| 2026-10-12 | E2E flakiness: one retry; flaky tests warn with a trace but don't block deploys; tests wait for the parish layer, not the basemap | [e2e-flakiness](reports/e2e-flakiness.md) |

Release `v0.1.0` (2026-10-12) covers everything up to e2e flakiness; `0.2.0` (2026-10-14) adds zoom levels; `0.2.1` (2026-10-14) the phone polish; `0.2.2` (2026-10-14) the camera limits; `0.2.3` (2026-10-15) the shape-aware camera; `0.3.0` (2026-10-15) the dark theme; `0.3.1` (2026-10-15) quiet road-shield filters; `0.4.0` (2026-10-17) protected areas; `0.4.1` (2026-10-18) the protection explainer and zoom fade; `0.5.0` (2026-10-18) the concelho card; `0.6.0` (2026-10-19) the PT/EN toggle and theme selection; `0.7.0` (2026-11-02) the 3D selection; `0.7.1` (2026-11-02) dependency updates; `0.7.2` (2026-11-03) dark-mode slab labels and protected areas on the slab; `0.8.0` (2026-11-03) towns, the whole-country button, housing and income in the card, and the shortlist; `0.9.0` (2026-11-09) the visual polish pass; `0.10.0` (2026-11-15) the land check and the Pi source watcher; `0.11.0` (2026-11-16) the legal PNCT definition, disputed parishes and PNCT Insights; `0.12.0` (2026-11-27) nearby services; `0.12.1` (2026-11-27) verified SUB positions and the fresh-checkout deploy guard; `0.13.0` (2026-12-05) the layer stack; `0.14.0` (2026-12-08) the Google Maps links; see [CHANGELOG.md](../CHANGELOG.md).
| 2026-12-25 | The next 30 years: a slider per parish (climate from CHELSA, regional population from Eurostat); the fake-door test behind a switch, off. 0.15.0 | [future-slider](reports/future-slider.md), [fake-door-switch](reports/fake-door-switch.md) |
| 2026-12-25 | Mining and energy: mining and prospecting areas, wind turbines and solar plants per parish (DGEG). 0.16.0 | [mining-energy](reports/mining-energy.md) |

## Land check

Click any point of mainland Portugal for a short report for land buyers. Data findings: [land-check/DATA.md](land-check/DATA.md); hosting: [land-check/HOSTING.md](land-check/HOSTING.md); report: [land-check](reports/land-check.md).

**v1: released as 0.10.0** (2026-11-15).

| Fact | Status |
|---|---|
| PNCT parish, parish and concelho name | Done (CAOP 2025 display geometry, client-side) |
| Structural wildfire hazard 2020–2030 (ICNF), 5 classes, as a hazard classification | Done (exact 25 m source cell; optional overlay, off by default) |
| Idealista links for the parish | Done (the existing links) |
| REN (Reserva Ecológica Nacional) | **Blocked**: DGT's SRUP WFS was down on 2026-11-15 (database error), and the licence conflicts (dados.gov.pt says CC BY, SNIT says consultation only). Next: written terms from DGT, then page the five regional WFS. |
| Fixed broadband / fibre (ANACOM) | **Not built, low priority** (re-checked 2026-12-13): the dados.gov.pt dataset is CC BY 4.0 since 2026-12-07, and the WMS answers a point query (`GetFeatureInfo`, technologies at a point). Still no file and no CORS headers. It can be unblocked in principle (backlog, "Fixed broadband in the land check"; [details](land-check/DATA.md#fixed-broadband-2026-12-13-re-check)). |

**Nearby services: released in 0.12.0 (2026-11-27)** (night task 11, 2026-11-26; [report](reports/night/11-nearby-services.md), [data](nearby-services/DATA.md)). Nearest SNS health centre, SNS emergency service, supermarket, primary and secondary school, pharmacy and train station, with road distance and drive time, in the parish/concelho panels and the land check (1 km grid), plus an overlay. Routing in Python (pyosmium + scipy), no server. Left: bus stops/public transport, the type of emergency service (SUB/SUMC/SUP: the SNS export's field is mis-joined), a population-weighted parish point (INE BGRI 2021 not downloadable on 2026-11-26), a newer SNS list.

Later candidates, each needing its own Phase 0 data check (source, licence, size, CRS):

- Burnt-area history (ICNF annual burnt areas, 1975 onwards).
- Flood zones: APA ARPSI (Áreas de Risco Potencial Significativo de Inundação) and flood hazard/risk maps. **Blocked** (2026-12-25): dados.gov.pt gives no licence for them; needs it in writing from APA.
- RAN (Reserva Agrícola Nacional): DGT, CC BY on dados.gov.pt (2026-12-25); check that against SNIT's own terms first, as for REN.
- Radon (APA / LNEG indoor radon or geogenic potential).
- Mining areas, wind turbines and solar plants as a map layer (the parish section is done, [mining-energy](reports/mining-energy.md)); LNEG PAER acceleration areas.
- High-voltage lines (REN, the grid operator).
- A dark-sky / light-pollution layer (VIIRS night lights or the World Atlas of artificial sky brightness).

## Pi jobs

Jobs on the Raspberry Pi (`prazo-pi`, next to the Prazo bot and Postgres), under `ops/pi/` ([README](../ops/pi/README.md)). They alert; they don't build or deploy.

| Job | Status |
|---|---|
| Source watcher: weekly check of the land check sources (ICNF hazard metadata and pinned SHA-256, the catalogue link, the REN WFS/WMS, dados.gov.pt licence and resources, SNIG use constraints, ANACOM capabilities); Telegram message on change, monthly forced SHA-256 check and heartbeat | **Done** (released with 0.10.0; install on the Pi pending) |

Later, not built:

- Automatic rebuild and preview deploy from the Pi. Only worth it once several datasets refresh regularly; today one dataset changes rarely, and the laptop deploy runs the full suite.
- Travel-time precomputation with Valhalla: not needed for now. Nearby services (0.12.0) computes the drive times in Python on the laptop in ~3 minutes (`make services`); a Pi job would only make sense to refresh the OSM extract on a schedule.
- An ADS-B receiver (RTL-SDR) feeding adsb.lol and OpenSky.

## Next

- Confirm ICNF's reuse terms for RNAP (and for BDG/RN2000, if Natura switches source). Until then RNAP is credited as "reuse terms not confirmed"; dropping it is one line in `scripts/protected_config.py`.

## Backlog

- Flood zones (APA, second-cycle flood maps): files and WFS exist on dados.gov.pt, but every record says "licence not specified" (checked 2026-12-24). Needs APA's written terms before it can be shown.
- The next 30 years v2: hot days and dry months (more CHELSA variables), the same section for concelhos.
- Protected areas v2: other restriction layers (REN, RAN, PDM zoning), per-site tooltips.
- Mobile coverage in the land check (idea 2026-12-09): operator-reported 2G/3G/4G/5G coverage per point, from ANACOM (GEO.ANACOM, quarterly; June 2026 data published). Not checked yet: likely the same view-only ArcGIS/WMS as fixed broadband (`Rede_Fixa`). Steps: (1) Phase 0 on ANACOM's mobile layer and any dados.gov.pt dataset (query? download? licence?); (2) if blocked, add `mobile` to `landcheck_config.BLOCKED` with watches, so the UI says "not checked yet" and the Pi watcher reports a change; (3) ask ANACOM for the fixed and mobile coverage files in one Lei 26/2016 request; (4) meanwhile a "Check coverage at GEO.ANACOM" link in the land check panel (at the tapped point, if GEO.ANACOM takes coordinates in the URL). Not OpenCellID: tower locations are not coverage (no invented values).
- Concelho card v2: câmara contacts for the 93 concelhos without PNCT parishes; a yearly refresh of the INE estimates (mid-June) and an `--online` re-check of the contacts. Rents (INE: 45–78 concelhos confidential), IMI (no openly licensed source; left out) and Junta contacts (a curation project): [07](reports/night/07-concelho-card-v2.md).
- Relief (hillshade and terrain, `task/05-terrain`, off by default) and a LiDAR slope layer (`docs/06-lidar-slope`): waiting for Mapterhorn's terms and a DGT data-centre login.
- Slow bearing swing after a selection (`task/09-bearing-swing`, behind `?swing=1`): not released.
- Other ideas: `docs/10-ideas` (report only).
- Fixed broadband in the land check (low priority; findings 2026-12-13, [DATA.md](land-check/DATA.md#fixed-broadband-2026-12-13-re-check)): the fixed technologies reported at the tapped point (fibre, DOCSIS 3.0/3.1, copper with or without ADSL) from ANACOM's `Rede_Fixa` WMS. Now CC BY 4.0, and `GetFeatureInfo` answers a point, but there is no file and no CORS. Low priority because Starlink lowers the value of this fact for rural buyers.
  - Options: (a) extend the `/api/coverage` Pages Function proxy planned for mobile coverage (item above; Phase 0 report on the unmerged branch `docs/mobile-coverage-phase0`) to fixed broadband; (b) bake it offline like the hazard grid: WMS `GetMap` per layer as transparent PNG masks (~25 m/px, ~18 images per layer at the 4096 px limit), validated against random `GetFeatureInfo` samples, published as static chunks and rebuilt quarterly (possibly a Pi job). The Pi is not a public API server. Mobile and fixed should share one approach: one `/api/coverage`, or one bake job. Option (b) reads coverage from rendered images: DATA.md ruled that out while there was no licence; with CC BY 4.0 on the WMS itself, confirm it is acceptable (the planned ANACOM email can ask) before building it.
  - Caveats: an empty answer is ambiguous (no network, or no reported address there), so the UI may only say "no reported coverage at this spot", never "no broadband"; the "Cobre (sem ADSL)" layer returns `Tecnologia` "Cobre (com ADSL)", so check which field (layer or attribute) to trust; data is quarterly (the previous calendar quarter), so show the quarter.
  - Follow-ups: update `landcheck_config.BLOCKED["broadband"].reason` (still says "no query, no licence"); teach `ops/pi/source_watcher.py` to check the WMS `GetCapabilities` `queryable` flags (its ArcGIS `capabilities` check would not have caught this); when it ships, add ANACOM to the attribution (map control, bottom sheet, About) and to `data/ATTRIBUTION.md`.
- Layer stack follow-ups (shipped 2026-12-05, see Done): stitched z13–14 renders for big parishes (Mértola renders at about z12, so minor roads and tracks are missing where PNCT buyers need them most); a protected-areas sheet; later buildings, green, wildfire hazard (a picture only, with the hazard disclaimer); aerial imagery needs a DGT Phase 0 first.
- Paid land report v0 (idea 2026-12-05): a downloadable PDF dossier per plot, built from the land check (PNCT status, ICNF hazard class, protected-area share, nearby services, concelho card, câmara contacts) with sources and dates; a "Get the full report" button in the land check panel. Generated server-side (Cloudflare Worker) so it never ships in the static files; merchant-of-record payments (Lemon Squeezy/Paddle) for EU VAT. RNAP stays out until ICNF confirms its reuse terms. Phase 0 prompt drafted for Claude Code (provider comparison, report spec, Worker skeleton in test mode). Later: alerts for shortlisted parishes, layer-stack posters, synced shortlist, CSV exports.
  - Phase 0 done 2026-12-06 on `feat/paid-report-phase0` ([report](reports/paid-report-phase0.md)): v0 is now **per parish and pregenerated** (3,049 parishes × EN/PT, `make reports`, 117 s, 753 MiB, private R2), not per plot and not rendered in a Worker. Lemon Squeezy is closed to new sellers; recommended provider: Stripe Managed Payments (MoR), runner-up Polar. Worker skeleton in test mode, not deployed; the button is a disabled preview behind `?paid=1`.
  - Polish 0.1.1 done 2026-12-06 ([report](reports/paid-report-polish.md)), all on `main`, not deployed:
    - `#f=` accepts the 18 CAOP letter codes (0302FA–FN, 0308FA–FE), and their feature ids no longer collide;
    - the report states the PNCT result in words;
    - the hazard note cites DL 82/2021 art. 42/60 (DL 56/2023) and DL 49/2022 art. 3 instead of the unsourced "contested and suspended", on the site too;
    - hyphenated place names don't break across lines;
    - full run 126 s, 787 MiB.
- Free map rotation: today off on purpose (`dragRotate: false`, `touchZoomRotate.disableRotation()`). Needs right/Ctrl-drag and two-finger twist, a compass button that resets north, and a decision on whether a user's own bearing survives clearing a selection (the 3D-selection invariant levels the camera today).
- Cloudflare Web Analytics (cookieless): wired in, off until a token is set (README, "Analytics"). It records no query strings and no hash routes, so per-insight (`utm_content`) and per-parish counts need something else (see `insights/catalog/usage.py`).
- Eventual migration from Cloudflare Pages to Workers static assets. Wrangler 4.149 already steers new projects there; `pnct-map` was created on classic Pages with `--force`.

## Decisions and rejected options

- **TopoJSON quantization 5e4:** rejected. It looks identical at the tested views, but its ~12 m steps break the 5 m accuracy budget enforced by `test_topojson_quantization_below_zoom12_pixel`. Kept 1.2e5 (~4.8 m).
- **Protected areas as PMTiles/vector tiles:** rejected for v1. The overlay is 214 KB gzipped and loads only on the first toggle. Tiles would add a request per tile on every pan and zoom, plus a new hosting path, for no gain at this size.
- **PMTiles:** not needed. The display data is ~430 KB brotli, under the 1 MB threshold, and PMTiles would add tile requests on every pan and zoom over slow mobile connections.
- **Cloudflare auto-deploy from GitHub:** not now. `npm run deploy` gates every upload on pytest, Vitest and e2e.
- **`--fail-on-flaky-tests` for deploy:** off. Flaky tests (passing only on the retry) print a warning with the trace; tests that fail both attempts still block.
- **Idealista vertex cap:** no limit was found on Idealista's side; the 60-, 100- and 150-vertex samples all worked. The pipeline still caps shapes at `MAX_VERTICES = 60`, also asserted in `web/src/shapes.test.ts`. Raising it would change link output and needs a deliberate update of the link snapshot.

## Known open items

- **One unexplained earlier e2e timeout:** a 15 s `toBeVisible` in the phone-portrait attribution test (`web/tests/e2e/mobile-attribution.spec.ts`) against the preview. It didn't reproduce in 40 runs with traces. The next occurrence will record a trace on the retry, and `npm run deploy` will print the `show-trace` command.
- **Phase-3 questions without a recorded answer** ([phase3-idealista-links](reports/phase3-idealista-links.md), "Open questions" 2–5). Confirm or close them:
  - hull parishes: one approximate link, or one link per part;
  - the unverified municipality slug and the `terreno-nao-urbanizavel` filter;
  - whether partial concelhos should get a concelho-level link;
  - the default land filter.
