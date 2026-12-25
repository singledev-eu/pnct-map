# pnct-map: context for Claude Code

Unofficial map of the mainland Portugal parishes covered by the PNCT (Programa Nacional para a Coesão Territorial), with Idealista property-search links per PNCT parish.
- **Live:** https://pnct.singledev.eu (Cloudflare Pages project `pnct-map`).
- **Repo:** https://github.com/singledev-eu/pnct-map. `main` is protected against force pushes and deletion.
- **What's next:** [docs/ROADMAP.md](docs/ROADMAP.md).

## Stack and layout

- **Data pipeline:** Python 3.12 (uv), geopandas/pyogrio/shapely, and mapshaper via `npx` (pinned 0.7.68).
- **Web app:** Vite + TypeScript + MapLibre GL JS. It's a static site with no backend. The basemap is OpenFreeMap "positron" (light) or "dark" (Dark Matter), with labels in the UI language. The UI is in English and European Portuguese.
- `data/`: pipeline inputs and outputs. The downloads (`data/external/`, `data/raw/*.pdf`) and large intermediates (`data/processed/*.geojson`) are gitignored. `data/contacts/camaras.csv`: the hand-curated câmara contacts. `data/manual/` (gitignored, never cleaned): local hand-annotated working files, e.g. the contact candidates (`scripts/contacts_candidates.py`).
- `scripts/`: pipeline steps and `polyline.py`:
  - parishes: `parse_pdf` → `build_parishes` → `build_geo` → `build_topo`, plus `build_shapes` and `build_outline`;
  - protected areas: `protected_config` → `fetch_protected` → `build_protected`;
  - concelho card: `concelhos_config` → `fetch_ine` → `build_concelhos`, plus `contacts_candidates` and `validate_contacts`;
  - mining and energy: `energy_config` → `fetch_energy` → `build_energy` (DGEG's register per parish);
  - the next 30 years: `future_config` → `fetch_future` → `build_future` (CHELSA climate per parish, Eurostat population per NUTS 3 region);
  - land check: `landcheck_config` → `fetch_landcheck` → `build_hazard` (ICNF wildfire hazard GeoTIFF → static overlay tiles + 25 m lookup grid chunks).
- `insights/`: **PNCT Insights**, twice-weekly data posts drafted to Telegram ([insights/README.md](insights/README.md)). `data/` (fetch, prepare with sanity checks; `prepared/` committed), `catalog/` (one function per insight, `@insight`), `render.py` (1080×1080 cards), `cli.py` (`python -m insights list|render|next`), `deploy/` (Pi systemd timer, Tue/Fri 09:00 Lisbon). Its tests are in `insights/tests/`.
- `tests/`: pytest for the pipeline, shapes, outline, protected areas and concelho data.
- `web/data/`: committed, built by the pipeline.
  - `pnct.topo.json` (display geometry), `shapes.json` (Idealista link shapes), `outline.json` (the camera outline, bundled).
  - Protected areas: `protected.topo.json` (overlay, lazy), `protected-slab.topo.json` (the overlay cut per parish, for the slab top, lazy), `protection.json` (shares per DICOFRE/DICO, lazy) and `protected.meta.json` (categories with EN and PT labels, bundled).
  - `concelhos.json` (population and contacts, lazy).
  - `future.json` (lazy) and `future.meta.json` (bundled): the next 30 years.
  - `energy.json` (lazy) and `energy.meta.json` (bundled): mining and energy.
  - `landcheck.meta.json` (bundled): names the land check files and carries the grid, source, dates and class labels. The files themselves (`hazard-<sha8>/{z}/{x}/{y}.png`, `hazard-cells-<sha8>/<i>.bin`, 3,517 plain files) are in the gitignored `web/public/landcheck/`, served by Pages. Pages ignores HTTP Range (200 with the whole file), so nothing may rely on Range ([docs/land-check/HOSTING.md](docs/land-check/HOSTING.md)).
- `web/src/`:
  - `main.ts`: app wiring, selection, focus mode, hash.
  - `layers.ts`: MapLibre layers and filters.
  - `data.ts`: TopoJSON → GeoJSON, indexes.
  - `links.ts` and `idealista.ts`: Idealista URLs. `gmaps.ts`: the "Open in Google Maps (satellite)" URLs (the visible area's centre and scale, `visibleCenter`; Google zoom = MapLibre + 1). main.ts keeps every `a[data-gmaps="view"]` href current.
  - `theme.ts`: the Auto/Light/Dark choice (Auto follows `prefers-color-scheme`), basemap style URLs and the map palette (mirrored by the `--map-*` CSS tokens).
  - `protected.ts`: protected-areas data and credits.
  - `strings.ts` (types, live bindings, formatters) with `strings.en.ts` / `strings.pt.ts`: every UI string. `i18n.ts`: language detection, `?lang=`, `data-i18n`. `controls.ts`: PT | EN toggle, theme button and "3D" button. `about.ts`: the About dialog. `intro.ts`: the first-visit intro under the toolbar (dismissal in localStorage `pnct-map:intro`).
  - `energy.ts`: the "Mining and energy" section. Say what is registered, never that a mine is working; no names of holders or directors.
  - `future.ts`: the "next 30 years" section of the parish panel. Never interpolate a year or split the region's population over parishes; the warning stays above the numbers.
  - `concelho.ts`: the concelho card. `panel.ts`, `sheet.ts` (phone bottom sheet), `legend.ts` (legend, overlay toggles, explainer), `search.ts`, `hash.ts`, `prefs.ts`.
  - `drill.ts`: the 3D selection (slab, rim and hover pop-up animation, the "3D" setting, reduced motion); the slab layers are in `layers.ts`, the rim geometry in `edges.ts`.
  - `landcheck.ts`: the land check lookup (PT-TM06 projection, parish point-in-polygon, the hazard cell: one chunk file per lookup); its panel is `Panel.showCheck`, its mode and overlay are wired in `main.ts`.
  - `camera.ts`: camera limits, the mainland outline, and the tilted-camera maths (`groundOffset`, `projectGround`, `groundUnder`, `fitProjected`). `basemap.ts`: the basemap style patches (Latin-only fallback, label language, shield filters, dark labels).
- `web/tests/e2e/`: Playwright specs. Shared waits are in `helpers.ts`.
- `web/scripts/`:
  - `perf.mjs`: throttled load timing; `--toggles N` times the focus toggle. `perf_3d.mjs`: the 3D selection on vs off on the same phone profile.
  - `shots.mjs`, `og_image.mjs`: screenshots and the share image. `readme_shot.mjs` (`npm run shots:readme`): the README screenshot.
  - Review shots: `drill_review.mjs` (3D fit, hover, colour, occlusion, interplay; run before and after a change), `drill_shots.mjs` (3D design options, a/b), `theme_shots.mjs`, `protected_shots.mjs`, `landcheck_shots.mjs` (the land check at the verification points, with the HTTP status of each land check file request), `concelho_shots.mjs`, `gmaps_shots.mjs` (the Google Maps links, phone/desktop × light/dark × EN/PT, with the hrefs), `i18n_shots.mjs` (PT/EN × light/dark), `phone_safe_area_shots.mjs` (iPhone insets, before/after), `polish_shots.mjs` (375/768/1440 × light/dark; run before and after a visual change), `deploy_check_shots.mjs` (a deployed site, `SHOT_BASE=<url>`: the `#f=0302FA` letter-code link on phone and desktop, a real land check tap near Monsanto at each sheet snap with where the hazard note and "Nearby services" sit, the About note; `ONLY=letter,check,about` picks parts). `settled.mjs` is their shared wait.
  - `e2e-flaky-report.mjs`: the flaky-test warning.
  - `check_deploy_target.mjs` (run by `deploy` and `deploy:preview` first, and again after the build, right before wrangler): refuses to deploy to `pnct-map` unless all three checks pass: no `DEPLOY_FORBIDDEN` file at the repo root, `origin` is `singledev-eu/pnct-map`, and nothing in `web/public/` or `web/dist/` matches a prefix in `web/deploy-forbidden-dirs.txt`. This repo has neither file; a checkout that must never be deployed here commits them, so the deploy is refused by the scripts, not just by convention.
  - `check_public_dirs.mjs` (run by `deploy` and `deploy:preview`): refuses to deploy when `web/public/` holds a data directory that no `web/data/*.meta.json` `"dir"` names, since Vite would upload it with the site.
- `web/public/`: `_headers` (caching, CSP, security headers), icons, OG image, robots.txt, sitemap.xml.
- **Fake-door test, switched off** (`FAKE_DOOR` in `web/wrangler.toml`, read by the build and the Functions; [switch](docs/reports/fake-door-switch.md)) ([docs/reports/fake-door.md](docs/reports/fake-door.md), [follow-ups](docs/reports/fake-door-followups.md)): `web/src/fakedoor.ts` puts "Get the full land report: €19" (`PRICE_EUR`) at the foot of the land check, parish and concelho panels. Nothing is sold. Opening a panel sends a fire-and-forget `POST /api/view` (once per panel per page view: the denominator); a click sends a fire-and-forget `POST /api/click` and opens a dialog that says reports aren't available yet and offers one email when they launch (`POST /api/interest`, explicit consent, privacy note in About `#about-privacy`).
  - Backend: Cloudflare Pages Functions in the same Pages project, `web/functions/api/{view,click,interest}.ts` and `[[path]].ts` (same origin, only `/api/*` runs a Function; any method but POST gets 405, an unknown POST path 404); the logic is `web/api/handlers.ts`. The e2e fixture (`tests/e2e/helpers.ts`) answers `/api/*` with 204, so specs see no 404s and a remote run never writes to D1.
  - Data: D1, configured in `web/wrangler.toml` (now the Pages project's configuration, applied on every deploy): `pnct-interest` (production) and `pnct-interest-preview` (preview deployments), schema in `web/migrations/` (`npx -y wrangler@4.149.0 d1 migrations apply <db> --remote`, plus `--env preview` for the preview database).
  - Privacy: no cookies, user IDs, IPs or user agents; nothing is logged with the email; emails are deleted on request, after launch, or after 12 months. Changing the consent sentence means bumping `CONSENT_TEXT_VERSION` in `api/handlers.ts` (a repeat sign-up stores the current version). The privacy note in About (`#about-privacy`) names the contact `contact@singledev.eu` (`CONTACT_EMAIL` in `about.ts`, a `mailto:` link) and must list everything collected.
  - Results: `npm run interest:report` (views, clicks, emails and their ratios, counts only; `-- --export` writes the emails to the gitignored `.artifacts/interest/` and prints only the path; `-- --preview` reads the preview database).
  - Deletion: `npm run interest:purge` (dry run: how many sign-ups are older than 12 months; `-- --apply` deletes them; `-- --email <address>` for a deletion request, dry run unless `--apply`; `-- --preview`). It prints counts only, never an email.
- `web/src/analytics.ts`: Cloudflare Web Analytics, added at run time once per page load; skipped for automated browsers (`navigator.webdriver`) and opted-out ones (`?analytics=off` sets localStorage `pnct-map:no-analytics`, `?analytics=on` removes it). The token is build-time only, from `CF_WEB_ANALYTICS_TOKEN` (env or gitignored `web/.env.production.local`; never in code; checked in `web/analytics.ts`). It records no query strings or hash routes (README "Analytics"). Every script or spec that opens its own browser context calls `blockAnalytics` (`web/scripts/block-analytics.mjs`); a Vitest guard enforces it. `test:e2e` builds with a made-up token: never deploy its `dist/`.
- `docs/`: `ROADMAP.md`, `i18n-glossary.md` (EN → PT terms), `reports/<task>.md` (one per task), screenshots and perf data.

## Commands

```sh
uv sync && uv run make all            # pipeline: downloads CAOP 2025 + the IEFP PNCT PDF (SHA-256 checked), rebuilds data, runs pytest
uv run make protected-fetch           # re-fetch RNAP (ICNF) and Natura 2000 (EEA, 1.36 GB once) into data/external/protected/
uv run make concelhos-fetch           # re-fetch the INE indicators into data/external/ine/ (REFRESH=1 for a new year)
uv run make concelhos                 # rebuild data/concelhos.json and web/data/concelhos.json (validates camaras.csv)
uv run make landcheck                 # ICNF hazard GeoTIFF -> web/public/landcheck/ (gitignored; deploys refuse without it)
uv run make insights                  # PNCT Insights: fetch INE/OSM, prepare (sanity checks), render every card to insights/out/
uv run python -m insights next --dry-run   # the next Telegram draft, without sending (env: INSIGHTS_TELEGRAM_BOT_TOKEN/_CHAT_ID)
cd web && npm ci && npm run dev       # dev server (data is committed; the pipeline is not needed)
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium   # once, for e2e

uv run pytest -q                      # pipeline tests (need data/processed/*.geojson, so on a fresh clone: make all)
cd web && npm test                    # Vitest, including the link snapshot
cd web && npm run test:e2e            # build + Playwright (1 retry; prints a flaky-test warning if any)
cd web && npm run test:all            # pytest + Vitest + e2e
E2E_BASE_URL=https://pnct.singledev.eu/ npm run test:e2e:remote   # e2e against a deployed site
E2E_SLOW_BASEMAP_MS=4000 npm run test:e2e   # stress: delays tiles.openfreemap.org requests by 0–4 s
node scripts/e2e-flaky-report.mjs     # re-print flaky tests (with trace paths) from the last run

cd web && npm run interest:report     # fake-door counts from D1 (-- --preview, -- --export)
cd web && npm run interest:purge      # dry run: sign-ups older than 12 months (-- --apply, -- --email <address>, -- --preview)
cd web && npm run deploy:preview      # test:all, build, deploy to https://preview.pnct-map.pages.dev
cd web && npm run deploy              # same, to production (main). Only after the user confirms.
```

- Wrangler runs through `npx` pinned at 4.149.0; the user runs `wrangler login` themselves.
- `gh` is logged in as `vopros21`.
- Never handle the user's credentials or tokens.

## Invariants

- **Link snapshot:** `web/src/__snapshots__/links.sha256.json` must stay at **0 differences**. Update it only for an intended link change (`npx vitest run -u`), and say so.
- **Link geometry:** Idealista links come from the full-resolution `web/data/shapes.json`, built by `scripts/build_shapes.py` from CAOP. They are never derived from the simplified display geometry.
- **Codec in two places:** URL and slug changes go in both `scripts/polyline.py` and `web/src/idealista.ts`, with their fixtures.
- **Content-hashed data:** the data files are imported with `?url`, so Vite content-hashes them into `/assets/` (immutable caching). `index.html` preloads the same hashed TopoJSON.
- **Attribution:** it must stay complete wherever it's shown: CAOP 2025 © DGT (CC BY 4.0), OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors, and the protected-area sources (ICNF RNAP, EEA Natura 2000; generated from `protected.meta.json`), with links. That covers the map control, the bottom-sheet credit and the About panel. Licence status: `data/ATTRIBUTION.md`.
- **Protected-area sources:** fetched offline only, never from the browser. `scripts/protected_config.py` is the single switch per category. Shares are computed on unsimplified CAOP and site geometry in EPSG:3763.
- **Parish layer readiness:** the app adds the parish layers on `style.load`, not `load`. `data-parishes-loaded` marks the first parish frame and `data-ready` the first full idle. `window.pnctMap` exposes the map for tests.
- **UI text:**
  - It lives only in `web/src/strings.en.ts` and `strings.pt.ts`. They share the `Strings` type, so a missing key doesn't compile, and `ui-text.guard.test.ts` flags literals elsewhere.
  - `index.html` holds `data-i18n` keys, not text. Data-derived labels carry both languages in their data meta (e.g. `protected.meta.json` `pt`).
  - PT is European Portuguese (AO 1990). Check new terms against [docs/i18n-glossary.md](docs/i18n-glossary.md) and add them there.
  - Place names are never translated.
- **Theme boot script:** the inline `<script>` in `<head>` of `index.html` is allowed by its SHA-256 in the CSP in `web/public/_headers`. Any edit to the script requires updating the hash; `i18n.test.ts` fails otherwise.
- **Phone / iOS Safari:**
  - Text inputs and selects stay at ≥ 16 px on phones and touch screens; Safari zooms into smaller ones on focus.
  - Bottom-pinned UI uses `env(safe-area-inset-bottom)`.
  - Full-height layouts use `dvh` with `vh` fallbacks.
  - Never use `maximum-scale` or `user-scalable` in the viewport meta: pinch zoom must work.
  - `mobile-safari.spec.ts` checks the first two with emulated insets.
- **Concelho contacts:**
  - They live in `data/contacts/camaras.csv`, with `pdm_status` `in_force` or `unclear`.
  - Verify every PDM link against the live site (or the Diário da República notice) before marking it.
  - Generic institutional contacts only (geral@, the switchboard), no personal data.
  - Check the CSV with `scripts/validate_contacts.py` (`--online` re-checks the URLs).
- **PNCT definition:** legal = the Portaria 208/2017 annex plus verified amendments (none found; `data/sources/pnct-legal-status.md`). `data/pnct_status.csv` lists the parishes where the IEFP list differs (`disputed`, with `legal_status`, a reason and ≥2 sources); `scripts/pnct_status.py` validates it and `build_geo`/`build_topo`/insights read it. The map shows a disputed parish in its own style and never as PNCT (`pnct` false, `disputed` true). Insights totals use `legal_status`; nothing names a disputed parish. Never edit the IEFP-derived lists to fix a dispute.
- **No invented values:** data shown in the UI is never estimated or filled in. A missing value shows "—" with a note ("not available" / "não disponível").
- **3D selection:**
  - Each slab layer holds only the selected feature (a filter by code). Slab colour follows eligibility (PNCT colour, neutral, or neutral with the PNCT parishes raised); never PNCT colour for a non-PNCT feature.
  - Every line layer (app and basemap) is below the extrusions, and slabs are always opaque, so no ground line shows through or across a slab. With a protected-areas overlay on, the selection's protected parts are drawn on the slab top (`protected-slab.topo.json`, built by `build_protected.py`), luminance-matched to the slab so labels keep AA (`contrast.test.ts`). Edges are rims extruded on the slab top (`edges.ts`), never ground lines over it. Only basemap labels are drawn over slabs.
  - Framing uses the projected footprint at the final pitch/bearing (`fitProjected`); hit tests on a slab top look at the ground under it (`groundUnder`).
  - Pitch and bearing belong to a selection: clearing it, turning 3D off or reduced motion levels the camera. Under `prefers-reduced-motion` there is no tilt, no slab, and selections jump. The constrain's padding offset goes through `groundOffset`, so camera limits hold with pitch.
- **Land check:** every fact shown traces to a dataset, with its source and date in the report; a missing value says so ("Not classified", "could not be loaded", "Outside mainland Portugal"), never a guess. The wildfire map is a *hazard classification*, never a building rule. Hazard values come from the exact 25 m ICNF cell (`hazard-cells-*/`), never from the display tiles. Facts without usable open data (REN, broadband) are listed in `landcheck_config.BLOCKED` and shown as not covered.
- **Insights:** the same "no invented values" rule: a missing dataset raises `Blocked`, never an estimate. Telegram calls are only `sendPhoto` and `sendMessage` (never `getUpdates`/webhooks: another app polls the bot); the token is never printed (`bot***`). Every insight has a hand-computed fixture test.
- **e2e waits:** wait for the parish layer (`waitForParishes` / `waitForParishView`), not the basemap. Use `waitForFullIdle` only before screenshots. No `waitForTimeout`.

## Working conventions

- **Branches:** one branch per task (`feat/…`, `fix/…`, `docs/…`). Fast-forward it into `main` only after the full suite passes, then push.
- **Deploys:** only from this repo (enforced by `check_deploy_target.mjs`). Preview first (`npm run deploy:preview`). Production (`npm run deploy`) only after the user confirms, usually after checking on their phone.
- **Reports:** each task ends with a report in `docs/reports/<task>.md`. The final report is copied to the clipboard with `pbcopy`, and the copy is verified.
- **Delegation:** bounded sub-tasks may be delegated to kiro-cli (`kiro-cli chat --no-interactive --trust-tools=fs_read,fs_write,execute_bash --model claude-sonnet-5.5`), with a spec and a file allowlist. Review its diff before accepting it. Specs and logs go to the gitignored `.kiro-logs/`.
- **Throwaway output:** screenshots and similar go to the gitignored `.artifacts/`. e2e screenshots go to `web/test-results/`.
- **Untracked local files:** before a merge or rewrite that untracks files, back up the local copies. A fast-forward over a "stop tracking" commit deletes the working copies.
