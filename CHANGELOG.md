# Changelog

## 0.16.0 (2026-12-25)

### For users

- **Mining and energy:** a new section in the parish panel lists the mining concessions and prospecting areas (status, minerals, hectares), wind turbines and solar plants registered in the parish, from DGEG's open data. It shows what is registered, not whether a mine is working ([report](docs/reports/mining-energy.md)).

### Infrastructure

- `make energy-fetch` / `make energy`: DGEG's four registers (CC BY 4.0) → `web/data/energy.json`. The fetch checks the licence text and the number of features.

## 0.15.0 (2026-12-25)

### For users

- **The next 30 years:** a new section in the parish panel, with a slider from 2025 to 2055. It shows the parish's climate (mean temperature, daily high in the warmest month, rain) under three levels of world emissions, and the population of its region, each with the range of the models and its source ([report](docs/reports/future-slider.md)). These are published projections, not forecasts, and the section says so first.
- **Phones:** the expanded map credits open in a full-width card above the legend.
- **Phones:** "Show on the map" from the full sheet waits for the sheet to slide down, so the marker no longer ends up behind the intro card.

### Infrastructure

- **Fake-door test behind a switch, off:** `FAKE_DOOR` in `web/wrangler.toml` turns the demand test on or off in the page and the API together; an off build contains none of its text or styles, and a deploy checks that ([report](docs/reports/fake-door-switch.md)).
- **Vite 8.3.3 → 8.3.7** (Rolldown 1.2.13 → 1.2.19): fixes CVE-2026-140097 (GHSA-p4f5-76q4-ffq7), remote code execution through a dev server exposed to the network with `--host`. Only the dev server is affected, not the built site.

## 0.14.1 (2026-12-21)

### Infrastructure

- **Own visits stay out of the analytics:** the Cloudflare Web Analytics beacon is loaded by the app instead of a static tag, and never in an automated browser or one that opened the site with `?analytics=off` (`?analytics=on` undoes it; both confirm with a short message). `cloudflareinsights.com` is also blocked in every Playwright spec and script ([report](docs/reports/analytics-own-visits.md)).
- **Deploy guards:** a deploy is refused from any other checkout (`check_deploy_target.mjs`) and with unreferenced data directories in `web/public/` (`check_public_dirs.mjs`).

## 0.14.0 (2026-12-08)

### For users

- **Open in Google Maps (satellite):** a map-pin icon at the end of the legend header (next to PT | EN, the theme and 3D) opens what you see in Google Maps' satellite view, in a new tab. The parish and concelho panels have the same link ("Open in Google Maps (satellite) ↗" / "Abrir no Google Maps (satélite) ↗"), and the land check opens the checked spot, close up (Google zoom 17). The view is centred on the middle of the map you can actually see (not behind the side panel or the phone sheet, and the ground in the middle of a tilted 3D view). Google's link has no tilt or rotation, so it opens flat and north-up; the tooltip says so. Only the coordinates and a zoom are sent ([report](docs/reports/google-maps-link.md)).

### Infrastructure

- `web/src/gmaps.ts`: the documented Maps URL (`api=1`, `map_action=map`, `basemap=satellite`), coordinates to 6 decimals, Google zoom = MapLibre zoom + 1 (512 vs 256 px tiles; checked against Google at two zooms), clamped to 0–21; `visibleCenter` finds the visible area's ground centre and its scale with a pitch (camera.ts `groundOffset`). No CSP change (a plain link out).
- Tests: Vitest with hand-computed fixtures (`gmaps.test.ts`), a Playwright spec (`gmaps-link.spec.ts`, desktop and phone × EN and PT, hrefs checked against MapLibre's own `unproject`), review shots (`scripts/gmaps_shots.mjs`).
- Phones (≤ 640 px): the legend header drops its dividers and tightens its gaps, so with the extra icon it stays as wide as before (clear of the zoom buttons and the expanded attribution).

## 0.13.0 (2026-12-05)

### For users

- **Layer stack:** a "Layers" ("Camadas") button in the parish panel opens the parish as an exploded 3D stack of four map sheets, bottom to top: base (the parish's land), water, roads & rail, and the outline with the parish name. Drag sideways to turn the stack; hovering, focusing or tapping a sheet lifts it. "Flat" lays the sheets side by side, and is the only layout with reduced motion on. A sheet with nothing mapped inside the parish says "Nothing mapped here"; one that can't be drawn says so. "Back to map" or Esc returns to the map. Credits (CAOP 2025 © DGT, OpenFreeMap, © OpenMapTiles, © OpenStreetMap) are shown in the dialog ([report](docs/reports/layer-stack-spike.md)).

### Infrastructure

- `web/src/layerstack.ts`: water and roads come from the basemap's own OpenMapTiles source, drawn by a hidden MapLibre map that exists only while it renders and is clipped to the parish; base and outline come from the parish geometry. No CSP change, no new dependency. Click to all sheets drawn: 2.3–3.3 s on the throttled phone profile, about 0.2 s on desktop; 10 open/close cycles leave no WebGL context behind.
- Tests: Vitest for the pure helpers (projection, clip path with holes, layer specs, layout), a Playwright spec (`layer-stack.spec.ts`), review shots (`scripts/layerstack_shots.mjs`) and timings (`scripts/layerstack_perf.mjs`).

## 0.12.1 (2026-11-27)

### For users

- **Nearby services, emergency positions checked:** four SNS basic emergency services (SUB) were verified against at least two independent sources each. SUB Lagos is now at the Hospital Terras do Infante (Avenida Dom Sebastião), where it has worked since July 2022, not at the old hospital in the historic centre (about 1 km away). SUB Loulé is on the Centro de Saúde de Loulé (about 600 m from the official coordinate), and SUB Albufeira on the Centro de Saúde de Albufeira. SUB Estremoz was confirmed as operating and stays where it was. The nearest emergency service changed for 38 parishes and 6 concelhos ([report](docs/reports/sub-verification-2026-11.md)).

### Infrastructure

- README "Before deploying": a fresh checkout needs `uv run make services` (and `make landcheck`) before `npm run deploy`; the deploy's refusal message now says so and names the command.
- Tests for the four verified positions: in the curated CSV and the built data (pytest), and on the rendered overlay (e2e).

## 0.12.0 (2026-11-27)

### For users

- **Nearby services:** every parish and concelho panel has a "Nearby services" block with the nearest SNS health centre, SNS emergency service, supermarket, primary (1.º ciclo) and secondary school, pharmacy and train station: the name, the road distance and the drive time ("Health centre · Centro de Saúde de Penamacor · 20 km · 25 min by car"). Parishes are measured from their main village or town, concelhos from their seat, and the block says which. Each name shows the place on the map; "OSM ↗" opens it in OpenStreetMap.
- **In the land check too:** the same rows for any clicked point, from a 1 km grid (the road nearest the spot). Where no road is within 1 km, the row gives the straight-line distance to the nearest one and says so.
- **Services overlay:** an optional legend toggle ("Nearby services") shows every facility as a dot coloured by category, faded out at the country view, with a "?" explainer (what the numbers mean, from where, by car without traffic, the data dates, not travel advice; in an emergency, call 112). `sv=1` in the URL.
- New credits in the map attribution, the phone sheet and About: SNS emergency services (CC BY 4.0); places from OpenStreetMap (ODbL).

### Infrastructure

- **`make services` / `make services-fetch`:** a pinned Geofabrik Portugal extract, OSM tag rules with tests (`scripts/services_config.py`), the curated SNS emergency list (`data/services/sns_urgencias.csv`), a car graph built in Python with pyosmium (OSRM-like speeds, `maxspeed`, oneways, access, tracks at 10 km/h), one `scipy` multi-source Dijkstra per category with the road distance along the fastest path. Outputs: `web/data/services.json` (lazy, content-hashed, 184 KB brotli), `web/data/services.meta.json`, the gitignored grid `web/public/services/` (419 files, 2.2 MiB, checked by `check_landcheck.mjs` before deploys, cached as immutable). New dependencies: `osmium`, `scipy`.
- Validated against the public OSRM demo on 40 trips (10 PNCT parishes × 4 categories): same facility, within 0.7 km and 1 min. Initial load unchanged (perf: parishes 7.2 s, ready 10.1 s on the throttled phone profile, before and after).

## 0.11.0 (2026-11-16)

### For users

- **PNCT now follows the law:** the map's PNCT definition is the annex of Portaria 208/2017 plus verified amendments (none found; [data/sources/pnct-legal-status.md](data/sources/pnct-legal-status.md)). 1,858 parishes are shown as PNCT.
- **Disputed parishes:** 5 parishes where the Portaria and the IEFP list (2026-02-04) disagree get their own amber hatch and dashed outline, never the PNCT colour:
  - Dem (Caminha) and São Bento (Porto de Mós): in the Portaria, missing from the IEFP list;
  - Raiva, Pedorido and Paraíso (Castelo de Paiva): on the IEFP list, not in the Portaria (added for EU funds by CIC Deliberação 20/2018).

  The tooltip, panel and land check say "Sources disagree" with links to the three documents, the concelho panel lists them, and the legend shows the source and the date checked. Castelo de Paiva now counts 1 PNCT parish (Real), not 4.
- **Insight landing paths:** `/i/<insight_id>` opens the normal map and keeps the path, so each Insights post can be counted.

### Infrastructure

- **PNCT Insights (`insights/`):** twice-weekly data cards (1080×1080, EN and PT) drafted to Telegram: `python -m insights fetch|prepare|list|render|next`. 26 insights, 25 ready; one blocked for lack of per-parish visit data. Sanity checks fail loudly, every insight has a hand-computed fixture test, totals use the legal definition and nothing names a disputed parish. Telegram calls are only `sendPhoto` and `sendMessage`. A Pi systemd timer (Tue/Fri 09:00 Lisbon) is in `insights/deploy/`, not installed yet.
- **`data/pnct_status.csv` + `scripts/pnct_status.py`:** the disputed parishes, each with its legal status, a reason and ≥2 sources, validated in the pipeline; `web/data/pnct-status.json` carries them to the map.
- **Cloudflare Web Analytics (optional):** cookieless beacon injected at build time only when `CF_WEB_ANALYTICS_TOKEN` is set (README, "Analytics"). e2e builds leave it out.

## 0.10.0 (2026-11-15)

### For users

- **Land check (v1):** "Check a spot" in the toolbar (filled while on). A tap or click on the map checks that point at once and puts a marker there. The report shows:
  - the parish and concelho, and whether the parish is PNCT;
  - the ICNF structural wildfire hazard class 2020–2030 of the 25 m cell under the point, as a hazard classification, not a building rule. Built-up land and water show "Not classified", because the ICNF map leaves them unclassified;
  - the Idealista links, the sources with their dates, and "Indicative only. Confirm with the câmara (PDM, licensing) before buying."

  Points at sea or in Spain are "Outside mainland Portugal". Shareable as `#chk=lat,lon` or `/check?lat=..&lon=..`.
  - On phones the report opens as a one-row peek (PNCT, hazard, place) that a tap or drag expands.
  - The map moves only if the panel or sheet would hide the point.
  - A short toast explains the mode the first time.
- **Wildfire hazard overlay:** a legend toggle (off by default, `hz=1`) with ICNF's five colours.
- **Not checked yet: REN and fixed broadband.** DGT's REN service was down and its licence is unclear, and ANACOM publishes only a map view ([docs/land-check/DATA.md](docs/land-check/DATA.md)).
- **Accessibility:**
  - With the keyboard, the map shows a crosshair at the centre of the visible map. Enter checks it, and the first time a toast says "Enter checks the centre · Esc exits".
  - Screen readers hear each result once ("PNCT: yes. Hazard: Very high. França"), not again when the report re-renders.

### Infrastructure

- **Land check pipeline (`make landcheck`):**
  - `fetch_landcheck.py` and `build_hazard.py` (rasterio) build plain static files on Pages: the overlay tiles, and one ~6 KB grid chunk per lookup.
  - No Worker, no R2 and no HTTP Range, which Pages doesn't serve.
  - `check_landcheck.mjs` gates both deploys on the files.
- **Pi source watcher (`ops/pi/`):** a weekly systemd job on the Raspberry Pi that sends a Telegram message when a land check source changes. It watches:
  - the ICNF hazard file's metadata, plus a monthly forced SHA-256 check against the pin;
  - the catalogue link and DGT's REN WFS/WMS;
  - the dados.gov.pt licences and resources, the SNIG use constraints and the ANACOM capabilities.

  It never builds or deploys.

## 0.9.0 (2026-11-09)

### For users

- **Title and intro:** a "Mapa PNCT" chip next to the search box, and on a first visit one dismissible line saying what the shaded parishes are, with a link to About.
- **Dark theme:** areas outside the PNCT are a neutral grey instead of the basemap's near-black, so the mainland keeps its outline along the Lisbon–Porto coast. Parish borders stay visible at close zoom.
- **Town labels:** concelho seats no longer crowd at mid zoom. Each is drawn with its dot or not at all; district capitals come first, the selected concelho's seat always shows, and more seats appear as you zoom in.
- **Legend:** an opaque background, so map labels don't show through its text.
- **Concelho card:** population and housing figures are stat tiles (the number, what it counts, its year). Where Portugal has the same figure the tile shows the difference, e.g. "−80% vs. Portugal (2 076 €/m²)".
- **Selection (3D off):** a solid 3 px outline at every zoom, and the rest of the map dimmed.
- **Controls:** the district dropdown matches the search field; "Only PNCT" is a switch; language, theme and 3D look like three different controls; the sheet header's ©, ☆ and × have tooltips and say what they do.

### Infrastructure

- `web/src/intro.ts` (dismissal in localStorage `pnct-map:intro`); the page has an `<h1>`.
- `MapPalette` gains `otherOpacity` and `parishLineOpacity` (mirrored by `--map-other-fill`); `FilterState` gains `seat` and `dim`; a `city-selected` layer between `city-seats` and `city-capitals`.
- The concelho card's sentence strings are replaced by tile labels (`peopleLabel`, `vsPortugal`, …) in PT and EN.
- `web/scripts/polish_shots.mjs`: review shots at 375/768/1440 px, light and dark.
- Tests: pytest 131, Vitest 216, e2e 164.

## 0.8.0 (2026-11-03)

### For users

- **Whole-country button:** "All" / "Tudo" under the zoom buttons clears the selection (like ✕), empties the search box and returns to the level country view. It's disabled while you're already there. On phones the zoom buttons now stay visible above the half-open bottom sheet.
- **Towns on the map:** the 278 concelho seats and 18 district capitals (from OpenStreetMap), with a dot and a label above the basemap's own labels. Capitals show from the country view, seats from about the concelho level. A legend toggle, "Towns (concelho seats)", is on by default and remembered.
  - **Edge pointers:** while something is selected, its concelho seat and the nearest district capital get a small pill at the edge of the visible map when they're off-screen ("↙ Coruche · 10 km").
- **Concelho card, "Housing and income":** median price per m² of homes sold (INE, 2025), gross income declared per taxpayer (IRS, 2024) and average monthly earnings of employees (Quadros de Pessoal, 2024), each with Portugal's value. All 278 concelhos have a value for all three.
- **Shortlist:** star (☆) a parish or concelho in its panel. The "★ n" toolbar button lists them; pick one to fly there, × removes it, and **Copy link** shares the list (`#list=…`). A shared list opens apart from your own and doesn't change it until you choose "Add to my shortlist". Stored in this browser only.

### Infrastructure

- `scripts/fetch_cities.py` (one Overpass query, cached with its OSM timestamp) and `scripts/build_cities.py` (seat per CAOP concelho; the build fails unless all 278 match) → `web/data/cities.json` (ODbL, lazy). `make cities` / `make cities-fetch`; `make all` includes it.
- `web/src/cities.ts`: the city layers (`metadata {"pnct:top": true}` puts a layer above the basemap labels) and the edge pointers.
- INE: `period="latest"` queries (`fetch_ine.py` resolves each indicator's latest period); `build_concelhos.py` fails if any concelho lacks one of the new values. `web/data/concelhos.json` 123 KB raw, 19.8 KB gzipped.
- `web/src/shortlist.ts`; `hash.ts` gains `list`.
- Tests: pytest 131, Vitest 207, e2e 153.

## 0.7.2 (2026-11-03)

### For users

- **Dark mode, 3D selection:** place names on a raised slab are readable again. The dark slab tops were bright teal under the grey labels (1.1:1 contrast); they are now deep (≥ 4.5:1 for every place-label colour on every slab and pop-up top, both themes), and the map around the selection is veiled more strongly in dark mode (0.75) so the selection still stands out. The light PNCT slab is a little brighter, which lifts positron's dark-grey names to AA too.
- **Partly-PNCT concelhos:** the concelho edge and its parish boundaries now rise above the raised PNCT parishes instead of disappearing under them.
- **Water names and rivers, both themes:** river and stream names show from zoom 10 in both themes (dark mode had none) in dark blue (light) or pale blue (dark) with an opaque halo, at ≥ 4.5:1 on the land, the PNCT fill, the veil and every slab top. River lines are drawn above the PNCT fill and the veil (below the slabs), so they no longer vanish inside PNCT territory.
- **Protected areas on a 3D selection:** the slab stays opaque with an overlay on. The protected parts of the selected concelho or parish are drawn on its top, tinted in the slab's own brightness (so labels keep their contrast) and outlined in the overlay colours. The parts load only when an overlay is turned on (`protected-slab.topo.json`, 282 KB gzipped).

### Infrastructure

- `web/src/contrast.ts`: WCAG contrast and a port of MapLibre's fill-extrusion top lighting, checked against canvas pixels; `contrast.test.ts` keeps every label colour at ≥ 4.5:1 on the rendered tops.
- `scripts/build_protected.py` `write_slab` (`--slab-only`): the display overlay clipped per parish and category; a concelho's part is merged at runtime.
- Screenshot scripts (`web/scripts/settled.mjs`) also wait for paint transitions to finish.
- `make clean` refuses while `data/interim/contacts/` holds files, and `scripts/contacts_candidates.py` now writes to the gitignored `data/manual/contacts/`.
- `web/src/basemap.ts` `waterLabels`: our own water label layers from the basemap tiles (`waterway`, `water_name`), names in the UI language; `layers.ts` `water-line`. `web/scripts/water_shots.mjs`: review shots.
- Tests: pytest 122, Vitest 196, e2e 140.

## 0.7.1 (2026-11-02)

### Maintenance: dependency updates

Development and pipeline dependencies only. The built site is byte-identical to 0.7.0.

- **Web (build and test tools):** vite 8.3.1 → 8.3.3, vitest 5.0.2 → 5.0.3 (with @vitest/mocker and @vitest/spy 5.0.3). Fixes the Vite and @vitest/mocker advisories.
- **Pipeline (Python):** Pillow 12.3.0 → 13.0.0 (a major; it comes in through pdfplumber, needed no code changes) and certifi 2026.7.22 → 2026.10.23. Fixes the Pillow and certifi advisories. The rerun pipeline produces byte-identical data.
- **Dependabot version updates:** weekly, grouped (npm development dependencies; uv), in `.github/dependabot.yml`.

## 0.7.0 (2026-11-02)

### For users

- **3D selection:** selecting a concelho or a parish tilts the map (50°, 40° on phones) and turns it slightly. The same feature always turns the same way, so a shared link lands on the same view. The selection rises as a slab over a faded map, and clearing it levels the map again.
  - **Drill-down:** selecting a parish inside the selected concelho lowers the concelho slab while the parish slab rises.
  - **Colour follows eligibility:**
    - PNCT parishes and whole-PNCT concelhos rise in the PNCT colour;
    - other parishes and concelhos rise in a neutral slab;
    - a partly-PNCT concelho is neutral with its PNCT parishes raised in the PNCT colour on top.
  - **Edges:** the slab's edge and, on a concelho, its parish boundaries are thin rims on the slab top. Nothing on the ground shows through or across the slab; only place labels are drawn over it.
  - **Hover (desktop):** hovering a parish inside a concelho slab pops it up. Elsewhere, the hover outline stays visible above the faded map.
  - **Protected areas:** while an overlay is on, the slab turns translucent, so the protection hatch shows on the selection.
  - **3D button** in the legend header ("3D view: on/off"): saved like the theme, and on by default, phones included. Under the system's reduced-motion setting there is no tilt and no slab, and the button is disabled.
- **Better framing:** every selection (a map click, search, a panel link, a link) is fitted inside the visible part of the map, left of the panel or above the bottom sheet. It's sized to 70% of that area unless it already covers 35–85% of it. This works in 3D, flat and under reduced motion (instantly there).
  - A parish clicked inside a selected concelho is no longer left tiny.
  - Small parishes and concelhos zoom in further than before (up to zoom 14 and 12).
- **Search box:** it shows the current selection's name however it was made (a map click, a panel link, a link), and empties when the selection is cleared. It used to keep the last query.

### Infrastructure

- `web/src/drill.ts`: the 3D setting, the slab, rim and hover pop-up animation (paint transitions on constant heights), and reduced motion. `web/src/edges.ts`: the rim geometry (edge quads, shared parish boundaries). Slab layers are in `layers.ts`. Each one is filtered to the selected feature, below the basemap labels, and every line layer sits below the slabs.
- `web/src/camera.ts`: the tilted-camera maths for MapLibre's perspective camera:
  - `groundOffset` keeps the outline camera constrain correct under pitch and bearing;
  - `projectGround` and `groundUnder` handle hit tests on a slab top;
  - `fitProjected` and `measureFootprint` frame the projected footprint.
- Links keep a tilted view's bearing (MapLibre's hash drops it while rotation gestures are off).
- Tests:
  - e2e `drill-3d.spec.ts` (33 tests): select/deselect pitch, reduced motion, the button, theme switch, fit on phone and desktop in 3D, flat and reduced motion, hover, colour in light and dark, layer order, overlays;
  - e2e `search-box.spec.ts`;
  - Vitest `drill.test.ts`, `edges.test.ts` and the camera maths.
- Scripts: `perf_3d.mjs` (the 3D selection on vs off on the throttled phone profile), `drill_review.mjs` and `drill_shots.mjs` (review and design-option screenshots), `readme_gif.mjs` (the README GIF).

## 0.6.0 (2026-10-19)

### For users

- **Português / English:** a compact PT | EN toggle in the legend header. Every UI string has a European Portuguese version: toolbar, legend, tooltips, search, panels, the concelho card, the protection explainer, the zoom hint, aria-labels, credits, About, error and empty states. Place names are never translated. Numbers and dates follow the language ("8 360", "4,2", "outubro de 2026" in PT). The "Report outdated info" issue stays in English (it's for the maintainers); its link label is translated.
  - On load: `?lang=pt|en`, then the saved choice, then the browser languages (any `pt*` → PT), then English. Switching saves the choice and writes `?lang=` into the address (the `#…` view is kept), so a copied link opens in the same language. The switch happens in place: no reload, the camera, selection, overlays and filters stay.
  - `<html lang>`, the page title and the meta description follow the language.
  - The basemap's place, water and road labels follow it too, where OpenStreetMap has a name in that language ("Sevilha" / "Seville", "Lisboa" / "Lisbon"). Without one, they show the same Latin-only name as before.
- **Theme: Auto / Light / Dark:** a button next to the language toggle cycles through the three, its icon and accessible name stating the current one ("Theme: Auto (system)"). Auto follows the system as before, including live changes; Light and Dark ignore it. The choice is saved; without storage the page stays on Auto. The page and the basemap start in the chosen theme (an inline script sets it before the CSS loads), so there is no flash of the other theme. The phone browser bar colour follows a forced theme too.
- On phones both controls sit in the collapsed legend chip, so they're one tap away without opening anything.
- **iPhone Safari zoom and safe-area fix (the bug also affected 0.5.0):**
  - The search field and the district select are 16 px on phones and touch screens. Safari used to zoom into the 14 px field on focus and stay zoomed, which clipped the toolbar and pushed the legend off-screen. Pinch zoom still works.
  - The legend chip, the map controls and the bottom sheet clear the home indicator and Safari's bottom toolbar (`env(safe-area-inset-bottom)`). The toolbar also clears the side insets in landscape.
  - Full-height layouts use `dvh` (with `vh` fallbacks): the sheet's half/full snap heights, the expanded legend, the explainer sheet and the search list.

### Infrastructure

- `web/src/strings.ts` (types, live `ui` / `t` / `tc` / `sheet` bindings, `setLang`, locale-aware `formatNumber` / `formatPct`), `strings.en.ts`, `strings.pt.ts`; `i18n.ts` (detection, `?lang=`, `data-i18n` filling); `controls.ts` (the toggle and theme button); `about.ts` (About rendered from strings). `index.html` has no text of its own.
- `protected.meta.json` carries Portuguese display labels per category (`pt`: source, as-of, licence, area designations), from `PtLabels` in `scripts/protected_config.py`. The overlay and share files are unchanged.
- Dark tokens in `style.css` are keyed on `:root[data-theme="dark"]` instead of the media query.
- CSP: `script-src` allows the boot script by its SHA-256.
- Tests: Vitest `i18n.test.ts` (PT/EN key parity, detection order, number formats, the theme state machine and storage fallback, boot script ↔ `theme.ts` parity, the CSP hash) and `ui-text.guard.test.ts` (no UI text outside the strings module; heuristic, limits documented in the file); pytest PT meta labels; e2e `i18n-theme.spec.ts` (both languages, persistence, `?lang=` override, live switch, forced themes with no flash, Auto following the system, no storage, keyboard, a 375 px phone in PT). `web/scripts/i18n_shots.mjs` for review screenshots. e2e `mobile-safari.spec.ts` (every text control ≥ 16 px at 375 px; toolbar, legend chip, controls and sheet clear emulated iPhone safe-area insets via CDP `Emulation.setSafeAreaInsetsOverride`; snap heights), `web/scripts/phone_safe_area_shots.mjs` for before/after shots.

## 0.5.0 (2026-10-18)

### For users

- **Concelho card:** clicking a concelho at country zoom shows two new sections in its panel; at parish zoom the parish panel has a collapsed "Concelho: <name>" section with the same card, loaded only when opened.
  - **Population (INE, CC BY 4.0):** the 2025 resident-population estimate; the change between the 2011 and 2021 Censuses (never an annual estimate against a Census, since the 2021+ estimates are administrative-based and differ from the Census by up to ±20% per concelho); the density (people/km², from the CAOP 2025 area); and the ageing index as a ratio, "4.2 older people (65+) per child (Portugal: 1.9)", with the index itself in an ⓘ. Partly-PNCT concelhos say "Figures for the whole concelho". A missing value shows "—", never an estimate.
  - **Câmara Municipal:** the website (shown as its domain), the general mailbox and phone, the urbanism page and the PDM page, for all 185 concelhos with PNCT parishes. The PDM link says "PDM in force" where the review confirmed it (158) and "PDM documents" with "Version in force not stated — check with the câmara." where the page doesn't say (24, `pdm_status` in the CSV); "Câmara contacts: not yet available" for the others. Where a câmara has no urbanism or PDM page, the card says so. Every card links SNIT (DGT) for the official PDM maps and has a "Report outdated info" link that opens a pre-filled GitHub issue (label `data`).
- **Phone bottom sheet:** a real drag handle. Drag it (or the header) up to ~90% of the screen, down to half, and down again to close; the handle is a button for the keyboard and screen readers, and nothing animates with Reduce Motion. The sheet's credits now sit behind a © button in its header, so the content scrolls to the bottom edge.

### Infrastructure

- **Population pipeline:** `scripts/concelhos_config.py`, `scripts/fetch_ine.py` (INE JSON API: 0012917 population, 0012909 ageing index, 0011609 Censuses; cached in `data/external/ine/`, retried, series guard), `scripts/build_concelhos.py` → `data/concelhos.json` (with the curators' notes) and `web/data/concelhos.json` (   96 KB raw, 16 KB gzipped, content-hashed, fetched on the first card). `make concelhos-fetch` / `make concelhos`; `REFRESH=1` for next year's estimates.
- **Contacts:** `data/contacts/camaras.csv`, curated by hand for the 185 PNCT concelhos (kiro-cli first pass per batch of 25, every PDM link checked against the live site or the Diário da República notice, ~20% of the other fields spot-checked; see `docs/reports/concelho-card-phase2.md`). `scripts/contacts_candidates.py` gathers candidates; `scripts/validate_contacts.py` checks the CSV offline (and URLs with `--online`): generic institutional mailboxes only, phone format, CAOP names; incomplete TLS chains and off-domain links are warnings.
- `data/ATTRIBUTION.md`: INE (CC BY 4.0) and the câmara websites.
- Tests: pytest `tests/test_concelhos.py` (coverage of the 278 concelhos and the 185 curated, value ranges, mainland sums, census-to-census change, series guard, contacts validation, size budget); Vitest `concelho.test.ts`; e2e `concelho-card.spec.ts` and `bottom-sheet.spec.ts` (touch drags on a 375 px phone). `web/scripts/concelho_shots.mjs` for review screenshots.
- **Screenshot scripts wait for a settled map again:** `theme_shots.mjs` and `protected_shots.mjs` passed a Promise-returning predicate to `page.waitForFunction`. Playwright awaits that Promise once, then judges the Promise object itself, which is always truthy, so the "settled" check ran once and returned even when it found the map unsettled. The new shared `web/scripts/settled.mjs` (`waitForSettled`) polls with `page.evaluate` until the check passes, and names the unmet condition on timeout. `readme_shot.mjs` uses it too. The scripts log how long each view took to settle. The one-frame wait in `camera-outline.spec.ts` is now a plain `page.evaluate`. Nothing in the site changes.

## 0.4.1 (2026-10-18)

### For users

- **"?" explainer in the legend:** a "?" button next to the "Nature protection" heading opens a plain-language note on what "protected" means for buying land (ownership, RNAP zones, Natura 2000 assessments, PDM classes, REN/RAN, the PIP, ruins registered as *artigo urbano*). It is a popover beside the legend on wide screens and a bottom sheet on phones. Esc, a click or tap outside, or its close button closes it, and focus returns to the button.
- **Protection layers fade in with zoom:** the RNAP tint and outline and the Natura 2000 hatch and outline are invisible at the country view and fade in to their 0.4.0 strength over 1.5 zoom levels, reaching it at the parish level (country-view zoom + 2). The country view shows the PNCT shading alone again. The toggles, the link (`pa=`) and the panel's protection shares are unchanged.
- **Zoom hint:** while an overlay is on and still faded out, the legend says "Zoom in to see protected areas".

### Infrastructure

- The fade range is derived from the viewport's country-view zoom (`camera.ts` `protectedFade`, from `levelZoom`) and is re-applied on resize, like the concelho/parish cross-fade.
- The explainer and hint strings live in `web/src/strings.ts` with the other protected-areas strings, ready for the PT/EN toggle.
- README screenshot: `docs/screenshots/desktop-protected.jpg` (Peneda-Gerês, both overlays, the Soajo panel), generated by `npm run shots:readme` (`web/scripts/readme_shot.mjs`), which checks the overlays are at full strength and the file is under 400 KB.
- Tests:
  - Vitest: the fade expression per layer and theme;
  - e2e `protected-areas.spec.ts`: overlay opacity ~0 at the country view and full when zoomed in (light and dark), the hint appearing and disappearing with zoom and toggles, the fade kept across a live theme switch;
  - e2e `protection-explainer.spec.ts` (new): keyboard, Esc, outside click, close button, focus return, theme tokens, the phone sheet at 375 px.

## 0.4.0 (2026-10-17)

### For users

- **Protected-areas overlays:** two new toggles in the legend, "Protected areas (RNAP)" and "Natura 2000", both off by default. RNAP (parques, reservas, paisagens protegidas, monumentos naturais) is a light orange tint (8% in light mode, 16% in dark) with a solid outline. Natura 2000 (ZPE and ZEC/SIC sites) is a violet "\" hatch with a dashed outline. Both read in the light and dark themes and sit under the parish lines and the selection outline. They are shown at every zoom, don't intercept clicks (selecting a concelho or parish works the same), follow "Only PNCT" (only the parts inside PNCT territory remain), and are carried in the link (`pa=rnap,natura`). On phones the toggles are in the collapsible legend. The first switch-on shows a small spinner and "Loading…" on the toggle row while the overlay file loads.
- **Protection share in the panel:** every parish and concelho panel says "Under protection: X% (RNAP Y%, Natura Z%)" and lists the protected areas covering at least 0.5% of it, whether or not the overlays are on. X% is the share inside either network (their union, not the sum). Shares above 0 and below 0.5%, mostly boundary slivers, show as "<0.5%" (the data keeps the exact value). A Natura 2000 name designated under both Directives is one line: "Estuário do Tejo · ZPE + ZEC".
- **Disclaimer:** the legend and the panel say "Indicator, not a verdict — check the municipal PDM."
- **Credits:** ICNF and EEA are added to the map attribution, the phone bottom-sheet credit and the About panel.

### Infrastructure

- New pipeline steps:
  - `make protected-fetch` / `scripts/fetch_protected.py`: fetches offline into the gitignored `data/external/protected/`. RNAP is paged out of ICNF's ArcGIS service (`f=geojson`, `outSR=4326`, count-checked). The EEA end-2024 GeoPackage is resumable and SHA-256 pinned. Each source records its URL, licence and fetch time.
  - `make protected` / `scripts/build_protected.py`: dissolves, clips to mainland land and simplifies (mapshaper 3%), and splits the overlay along the display PNCT outline (for focus mode). It computes the shares on unsimplified geometry in EPSG:3763.
- Sources are pluggable in `scripts/protected_config.py`: one line drops RNAP, or swaps Natura from EEA to ICNF `BDG/RN2000`.
- New committed data:
  - `web/data/protected.topo.json`: 214 KB gzipped, fetched on the first toggle;
  - `web/data/protection.json`: 25 KB gzipped, fetched on the first panel. Keyed by DICOFRE/DICO, with a `protection` block and per-field meta (source, url, as_of, licence), ready to merge into per-parish data cards;
  - `web/data/protected.meta.json`: bundled;
  - `data/processed/protected_sites.csv`.
- Initial load unchanged: only the JS grows (+2.4 KB transferred); the overlay and shares files are not requested until used.
- UI strings for the feature live in `web/src/strings.ts`, ready for the PT/EN toggle.
- `data/ATTRIBUTION.md` lists every source with its licence status. ICNF's reuse terms are still unconfirmed.
- Tests:
  - pytest: synthetic share cases, Peneda-Gerês parishes ≥ 99.5% RNAP, central Lisbon and Porto at 0%, union bounds, metadata, size budgets, fetch pagination (mocked);
  - Vitest: layer order, focus filter, theme carry-over, hatch, strings;
  - e2e `protected-areas.spec.ts`: toggles, hash, lazy load, panel shares, selection through the overlays, focus, both themes with no console warnings, live theme switch, credits, phone legend;
  - `web/scripts/protected_shots.mjs`: review screenshots.
  - The credit expectations in `mobile-attribution.spec.ts` now include ICNF and EEA.

## 0.3.1 (2026-10-15)

### Infrastructure

- **No console warnings on a light load:** positron's three road-shield layers filter on `["<=", ["get", "ref_length"], 6]`. Roads without a ref have no `ref_length`, and MapLibre warned for each layer. `basemapStyle()` now wraps the value as `["coalesce", ["get", "ref_length"], 1000]`, in those filters only. A road without a ref still fails the filter, as before; a fallback of 0 would have matched every such road. Nothing on the map changes.
- Tests:
  - Vitest checks the patched filter;
  - the light-load e2e test loads at z12, waits for full idle and asserts no console warnings, like the dark one.

## 0.3.0 (2026-10-15)

### For users

- **Dark theme:** the map follows your device's light or dark setting automatically. In dark mode, the basemap is OpenFreeMap's dark style (Dark Matter), and the panel, search, legend, buttons, attribution and About dialog are dark too. PNCT parishes are a brighter teal that stands out on the dark map, and place names are brighter so they read over it. Switching the device theme while the page is open updates everything at once and keeps your view, selection and "Only PNCT" filter. The phone's browser bar matches the theme. There is no manual toggle.
- **Light theme:** unchanged, except that the grey secondary text is a little darker, to meet the WCAG AA contrast minimum on badges and highlighted search results.

### Infrastructure

- `web/src/theme.ts`: style URLs and the map palette per theme. All UI colours are CSS custom properties with a dark override; the legend swatches read the same `--map-*` tokens, and a Vitest check keeps them in step with the palette.
- A theme switch diffs the new basemap into the current style with the app layers rebuilt in the new palette, so the sources, feature state, camera and filters stay.
- The app layers now go above every non-label basemap layer (`appLayerIndex`). In positron that's the same place as before; in Dark Matter it keeps the near-black roads under the PNCT fill.
- A missing-image resolver gives sprite images missing from the basemap a 1×1 transparent stand-in, so the dark style's missing `wood-pattern` no longer logs a warning.
- Tests:
  - e2e `theme.spec.ts`: light load, dark load (the dark style is the first request and there are no console warnings), selection and focus in dark, and live switches that keep the camera, selection, focus, layers and level;
  - `web/scripts/theme_shots.mjs`: review screenshots in light and dark, desktop and phone.

## 0.2.3 (2026-10-15)

### For users

- **The camera follows the shape of Portugal:** the 0.2.2 limit was a rectangle around mainland, whose corners still let the map centre sit over Andalusia (Cádiz, Seville) or Galicia (Vigo, Ourense). Now the centre of the visible map stays over mainland Portugal: up to about 2 km past the Spanish border and about 20 km out to sea. Spanish towns just over the border, such as Badajoz, can no longer be centred, while Elvas, Miranda do Douro, Vila Real de Santo António, Caminha, Sagres and Cabo da Roca still can. Drags and flings stop smoothly at the edge, with no jitter.
- **Border selections stay framed:** the limit applies to the part of the map not covered by the side panel or the bottom sheet. A concelho or parish on the border still lands clear of the panel. When the panel closes, the map eases back over Portugal if needed.

### Infrastructure

- New pipeline step `scripts/build_outline.py` (`make outline`), run by `make all`. From CAOP 2025, it builds the mainland outline:
  - a 2 km buffer along the Spanish border (CAOP `cont_trocos`, `Portugal#Espanha`) and a 20 km buffer at sea;
  - simplified to 175 vertices: `web/data/outline.json`, 3.3 KB, bundled into the JS (+1.4 KB brotli).
- `constrainView` (`web/src/camera.ts`) keeps the viewport rule and replaces the per-axis centre box: it clips the outline to the viewport rule's box and projects onto it. That makes it a fixed point, so a camera it has constrained never creeps.
- Tests:
  - pytest `test_outline.py`;
  - Vitest: the outline, the clipping, the fixed point over a grid of zooms and panel states, and the edge towns and Spanish cities;
  - e2e `camera-outline.spec.ts`: the Spanish cities at country and parish zoom, the edge towns at z12 and z14, a shared Badajoz link, a mouse drag with inertia, a touch fling, and a border concelho with the panel open and closed.

## 0.2.2 (2026-10-14)

### For users

- **The camera stays over Portugal at every zoom:** the map centre stays within mainland Portugal plus about 0.25° (~25 km), so panning, flinging or flying can no longer drift off to Morocco (Tangier) or deep into Spain. Sagres, the Minho and the border parishes can still be centred, and edges stop smoothly with no bounce-back.
- **Zooming out always ends at the exact country view, on every screen shape:** desktop, phone, landscape phone and ultra-wide. Before, a zoom-out anchored away from the centre could stop short: about 1.2° south on desktop, with the north of the Minho cut off, or about 1.1° to the side on phones. Selecting a concelho or parish near the coast or the border still frames it clear of the side panel or the bottom sheet.

### Infrastructure

- The camera rules are one tested function (`constrainView` in `web/src/camera.ts`), plugged into MapLibre's `transformConstrain` hook. A data-driven unit test (`camera.fits.test.ts`) checks that no concelho or parish selection is ever moved by them, on two phone and two desktop sizes.
- New e2e spec `camera-center.spec.ts`: panning toward Tangier and Madrid, every frame of a drag with inertia, an Algarve concelho selected with the bottom sheet open, and a zoom-out from Sagres on desktop and phone.

## 0.2.1 (2026-10-14)

### For users

- **Collapsible legend on phones:** on screens up to 640 px wide, the legend starts as a small "Legend" chip, so it no longer covers the Algarve at the country view. A tap (or Enter/Space) expands it, and the choice is remembered on this device; the page also works without storage. Desktop keeps the full legend.
- **No more non-Latin glyph downloads:** basemap labels now show only the Latin name of places that also have a non-Latin one, such as northern Morocco at the map's southern edge ("Tanger"). The Arabic (`1536-1791`, `65024-65279`) and Tifinagh (`11520-11775`) glyph ranges are no longer requested, at any camera position.
- **Faster on phones:** on the throttled phone profile (Pixel 7, Fast 3G, 4× CPU), the map is fully idle after **10.1 s instead of 12.0 s**, and cross-origin bytes drop from **593 KB to 261 KB**. Parishes still appear after about 7.3 s.

### Infrastructure

- e2e: `basemap-glyphs.spec.ts` asserts that no Arabic/Tifinagh glyph range is requested on a phone viewport, with a tile containing Tangier loaded. `legend.spec.ts` covers the collapsed default, tap, keyboard, persistence, blocked storage, desktop, and overlap with the controls and attribution.
- `scripts/perf.mjs` prints the glyph ranges requested per run.

## 0.2.0 (2026-10-14)

### For users

- **Zoom levels:** at country zoom the map shows concelhos, shaded as whole PNCT, partly PNCT (light, hatched) or not PNCT. A click or tap on a concelho selects it and zooms in to its parishes. Inside, parishes behave as before, with concelho outlines kept for context. The two levels cross-fade at the threshold, and focus mode hides not-PNCT concelhos at concelho level.
- **Camera limits:** you can't zoom out past the view where mainland Portugal just fits. That limit follows the window size and phone rotation. Panning is kept to mainland plus about 1.5°.

## 0.1.0 (2026-10-12)

First public release, live at https://pnct.singledev.eu.

### For users

- **Map of the PNCT territories:**
  - All 3,049 mainland parishes from CAOP 2025, with the 1,861 parishes on the official PNCT list (IEFP, 4 February 2026) shaded.
  - Concelho boundaries.
  - A hover tooltip, and a parish or concelho panel: side panel on desktop, bottom sheet on phones.
- **Search** across parishes and concelhos, and a **district filter**.
- **Idealista property-search links** for every PNCT parish: a polygon search (buy or rent; land, houses or buildings; land filters). When the whole concelho is PNCT, the municipality page is linked too. The links are only generated; the site never contacts Idealista.
- **Focus mode ("Only PNCT"):**
  - It hides everything outside PNCT territory: parishes, outlines, and concelhos without PNCT parishes.
  - Those parishes ignore hover and clicks, and search only finds PNCT places.
  - Districts without PNCT parishes (Lisboa) are disabled.
- **Shareable links:** the map view, the selection, the filters, focus mode (`focus=1`) and the search options are all kept in the URL.
- **Faster first view:** on a throttled phone profile, parishes appear after about 7.2 s instead of 12.8 s, ahead of the basemap labels.
- **Phones:**
  - The map credits sit behind a compact ⓘ button that never covers the legend.
  - The bottom sheet carries the full linked credits.
  - Header controls have 44 px tap targets.
- **About panel:** the data sources and licences, and a clear note that this is unofficial and not affiliated with Idealista.

### Infrastructure

- **Data pipeline** (`uv run make all`): it downloads CAOP 2025 and the IEFP PNCT list, both checksum-verified, matches the list to parishes, and builds:
  - simplified display geometry (TopoJSON, quantization 1.2e5);
  - full-resolution Idealista search shapes.
- **Hosting:** Cloudflare Pages (direct upload).
  - The data files are content-hashed and cached as immutable.
  - `_headers` adds the security headers and a verified CSP.
  - Open Graph image, robots.txt and sitemap.xml.
- **Tests:**
  - pytest for the pipeline.
  - Vitest for the URL codec, the shapes, and a snapshot of every Idealista link.
  - Playwright e2e, including focus mode and the phone layout.
- **Deploys:** `npm run deploy` runs every suite before uploading. Flaky e2e tests (passing only on a retry) warn with a trace instead of blocking.
- **Repo:** published on GitHub under the MIT licence; the data keeps its own licences. History was cleaned once before publishing, `main` is protected, and Dependabot alerts are on.
