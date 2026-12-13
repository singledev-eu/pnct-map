# Fixed broadband findings (2026-12-13)

Docs-only task. It records the ANACOM fixed-broadband re-check of 2026-12-13 as a **low-priority** backlog item. The re-check was done by hand in a browser at geo.anacom.pt and dados.gov.pt, after the Pi source watcher alerted on a licence change. No code changed.

## What changed in the source

- **Licence:** the dados.gov.pt dataset `cobertura-da-rede-fixa-de-comunicacoes-eletronicas` went from `notspecified` to CC BY 4.0 (dataset updated 2026-12-07). Its only resource is still the WMS endpoint (type API). There is no file.
- **ArcGIS REST** `Rede_Fixa/MapServer`: still "Map" only. `identify` and `/8/query` are not supported.
- **WMS** `Rede_Fixa/MapServer/WMSServer`: all 5 layers are `queryable="1"`. `GetFeatureInfo` (1.3.0, `CRS:84`, GeoJSON) returns the technologies at a point. Samples:
  - Porto and Monsanto village: copper ± ADSL and fibre.
  - Castelo Branco: copper ± ADSL, DOCSIS 3.0 and fibre.
  - Bragança: copper ± ADSL, DOCSIS 3.1 and fibre.
  - Open land near Monsanto: empty.
- **Caveats:**
  - The WMS sends no CORS headers.
  - An empty answer is ambiguous, so the UI may only say "no reported coverage at this spot".
  - The "Cobre (sem ADSL)" layer returns "Cobre (com ADSL)".
  - Updates are quarterly.

## Edits

- `docs/ROADMAP.md`:
  - **Land check table, broadband row:** "Blocked" becomes "Not built, low priority", with the new status. It links to the DATA.md subsection.
  - **Backlog:** a new item, "Fixed broadband in the land check (low priority)". It has:
    - the two options: (a) extend the planned `/api/coverage` proxy; (b) an offline bake of WMS `GetMap` masks, validated with `GetFeatureInfo` and rebuilt quarterly, not with the Pi as an API server;
    - a shared approach with mobile coverage;
    - the caveats;
    - the follow-ups: the `BLOCKED["broadband"].reason`, WMS `queryable` checks in the source watcher, and ANACOM in the attribution and `data/ATTRIBUTION.md` when it ships.
  - **"Last updated"** is now 2026-12-13.
- `docs/land-check/DATA.md`:
  - a new subsection, "Fixed broadband, 2026-12-13 re-check", under note 3, with findings 1–4, the URLs and the sample points;
  - the Phase 0 table row now points to that subsection.

## Notes for the owner

- **Mobile coverage branch:** the mobile-coverage Phase 0 work (its `/api/coverage` plan and report) is still only on the unmerged branch `docs/mobile-coverage-phase0`, which I left alone. On main, the backlog item names that branch instead of linking a report that doesn't exist on main yet. I put the new item after "Other ideas" and away from the mobile item, so merging that branch later shouldn't conflict. Its watcher-row change ("installed on the Pi") is also still only on that branch.
- **Option (b) and DATA.md:** DATA.md said earlier that reading coverage out of rendered map images "would mean scraping a viewer". That was written when there was no licence. The backlog item says to confirm (b) is acceptable under CC BY 4.0 before building it, for example in the planned ANACOM email.
- **Left as they are:** `scripts/landcheck_config.py` (its reason still says "no query, no licence"), the source watcher and the app.

## Checks

- `npm run test:all`: pytest 361 passed; Vitest 379 passed (27 files); Playwright 245 passed (9.0 min). No flaky tests.
- `docs/broadband-findings` was fast-forwarded into `main` and pushed.
