# Fake-door follow-ups (2026-12-11)

Follow-ups to [fake-door.md](fake-door.md), on branch `feat/fake-door-followups`, fast-forwarded into `main`.

## Summary

**Done** (public `main` at `6c0b84f`, pushed; **preview: https://preview.pnct-map.pages.dev**, this deploy https://7bdb80f4.pnct-map.pages.dev)
1. **Contact address:** the privacy note links `mailto:contact@singledev.eu` in both places, in EN and PT. No TODO is left in the note.
2. **View counter (the denominator):**
   - `POST /api/view` fires once per panel per page view (land check, parish, concelho). Reopening a panel or switching language doesn't count again.
   - Migration `0002_views.sql` is applied to both D1 databases.
   - `interest:report` now shows views, clicks/views and emails/views by source, language, price and day.
   - The privacy note lists panel opens.
3. **Consent version on a repeat sign-up:** it's stored as well as `ts`, with a test.
4. **The Phase 0 `?paid=1` preview is retired:** `paid.ts`, its test, strings, CSS and glossary rows are gone, and nothing else depended on them.
5. **`npm run interest:purge`:**
   - by default a dry run counting sign-ups older than 12 months;
   - `-- --apply` deletes them;
   - `-- --email <address>` handles a deletion request;
   - `-- --preview` targets the preview database.
   - It prints counts only.
6. **405 for other methods:** any method but POST on `/api/*` gets 405 with `Allow: POST`. An unknown POST path gets 404. The site's HTML is never served under `/api`.

**The pass mark** is now in `fake-door.md`: over the first 4 weeks of production data, **clicks/views ≥ 2% and emails ≥ 20**.

**Waiting on you:** check the preview on your phone, then deploy production yourself: `cd web && npm run deploy`. Production has 0 views, 0 clicks and 0 emails, and the `views` table is ready in `pnct-interest`.

---

## 1. Contact address
- `about.ts` has `CONTACT_EMAIL = "contact@singledev.eu"`. The privacy note's `{contact}` placeholder, in "Who runs this site" and "Deletion", is now a `mailto:` link. It isn't translated and has no `target`, since it's a mail link.
- The `privacyContact` string and its `[TODO: …]` placeholders are removed from `strings.ts`, `strings.en.ts` and `strings.pt.ts`. No glossary change was needed.
- The e2e checks the link twice with `href="mailto:contact@singledev.eu"`, and that the note contains no "TODO". On the preview: links `["mailto:contact@singledev.eu","mailto:contact@singledev.eu"]`, TODO absent. Shot: `.artifacts/fake-door-followups/phone-en-about-privacy.png`.

## 2. View counter
- **API:** `POST /api/view` with body `{source, lang, price_eur, parish_code?}`. It shares `handleCount` with `/api/click`, so validation, the 2 KB limit, the JSON-only rule, the error shape, `no-store` and the absence of cookies, IDs, IPs and user agents are identical. The route is `functions/api/view.ts`.
- **Schema:** `migrations/0002_views.sql` creates the `views` table with the same columns and CHECKs as `clicks`, plus `views_ts`. Applied with `wrangler d1 migrations apply pnct-interest --remote` and `… pnct-interest-preview --remote --env preview`; both show `0002_views.sql ✅`.
- **When a view is sent** (`fakedoor.ts`):
  - When a land check, parish or concelho panel opens with the button, fire-and-forget like the click.
  - Deduped per page view by the key `source:code` in an in-memory set. Reopening the same parish, or the re-render after a language switch, isn't a new view; a reload is.
  - A land check counts once per parish per page view, so checking several points in the same parish is one view.
  - Nothing is stored in the browser.
- **The report** adds `views` and the ratios `clicks/views`, `emails/views` and `emails/clicks` to every table (source, language, price, day) and to the total line.
- **The privacy note** (EN and PT) now says: "Opening a land check, parish or concelho panel, and a click on that button, record the same without any email, once per panel per visit." The "Why" item says it counts "how many people see the button and want the reports". The consent sentence is unchanged, so `CONSENT_TEXT_VERSION` stays `2026-12-11`.
- **e2e default mock:**
  - Every panel open now calls `/api/view`. The e2e server (`vite preview`) has no API, so the shared fixture in `tests/e2e/helpers.ts` (`answerApi`) answers `/api/*` with 204.
  - This also means a run against a deployed site (`E2E_BASE_URL`) never writes test rows to D1.
  - Two specs that make their own browser contexts, `i18n-theme` and `nearby-services`, call it too. The first full run caught `i18n-theme` logging the 404 (`6c0b84f`).

## 3. Consent version on a repeat sign-up
- `ON CONFLICT (email) DO UPDATE SET ts = excluded.ts, consent_text_version = excluded.consent_text_version`.
- **Test:** a row stored with version `2026-01-01`, then re-submitted, ends with `CONSENT_TEXT_VERSION`, still one row, with a newer `ts`. With the old SQL the test fails; I checked by reverting the line.

## 4. The Phase 0 `?paid=1` preview, retired
Removed:
- `web/src/paid.ts` and `paid.test.ts`;
- the `paidPreview()` call in `panel.ts` (`showParish`);
- `paidHeading`, `paidButton` and `paidNote` (type, EN, PT);
- the `.paid-report` CSS rule;
- the glossary rows "Parish report (PDF)", "Get the parish report" and "not on sale yet / Preview only".

`CLAUDE.md` had no mention of it. A grep of `web/src`, `web/tests`, `web/scripts`, `index.html` and `CLAUDE.md` finds no remaining reference.

Kept, because they're the PDF report's own design and history: `worker/` (the Phase 0 checkout skeleton, not deployed), `docs/reports/paid-report-*.md`, and the report-checklist glossary rows.

## 5. `npm run interest:purge`
```sh
cd web
npm run interest:purge                                 # dry run: sign-ups older than 12 months (production)
npm run interest:purge -- --apply                      # delete them
npm run interest:purge -- --email someone@example.org  # dry run for one address (a deletion request): 0 or 1
npm run interest:purge -- --email someone@example.org --apply   # delete it
# add --preview to any of these for pnct-interest-preview
```
- **Age rule:** "older than 12 months" means `ts` before the same instant one calendar year earlier (UTC), using the latest sign-up because a re-submit updates `ts`.
- **What it deletes:** `interest` rows only. Clicks and views hold no personal data.
- **Email handling:**
  - the address is normalised like the API stores it (trimmed, lower-cased);
  - it's checked for an email's shape, and refused otherwise without reading anything;
  - it's quoted as a SQL literal with quotes doubled;
  - it's never printed: output is counts only, and if wrangler fails, the address is redacted from its error output.
- **Why `--email` is a dry run without `--apply`:** it's the same safety rule as the age purge, and the dry run says "Add --apply to delete".
- **Code:** a shared helper, `scripts/d1.mjs`, holds the wrangler call and the pure SQL helpers, used by both scripts. Its Vitest test (`src/interest_scripts.test.ts`) covers the cutoff (including 29 February), the WHERE clauses, normalising, and quoting a quote-laden address.

**On the preview database:**
```
dry run, pnct-interest-preview (preview): 0 row(s) older than 12 months would be deleted. Add --apply to delete.
dry run, pnct-interest-preview (preview): 1 row(s) for that email address would be deleted. Add --apply to delete.
pnct-interest-preview (preview): deleted 1 row(s) for that email address.
dry run, pnct-interest-preview (preview): 0 row(s) for that email address would be deleted. Add --apply to delete.
```
Production dry run: `0 row(s) older than 12 months`.

## 6. 405 for other methods
- Each Function now exports `onRequest`, wrapped in `onlyPost()`: any method but POST gets `405 {"error":"method"}` with `Allow: POST`.
- A catch-all, `functions/api/[[path]].ts`, does the same for any other `/api/*` path, and answers an unknown POST with `404 {"error":"not_found"}`.
- wrangler's generated routes are now `include: ["/api/*"]`, so the static site still never runs a Function.
- **On the preview:** GET, HEAD, PUT, DELETE and OPTIONS on `/api/click`, `/api/view`, `/api/interest` and `/api/whatever` all returned `405 allow=POST` (20 of 20). `POST /api/whatever` returned `404 {"error":"not_found"}`.

## Tests
- **Vitest:**
  - handlers against the local D1: 38 tests, up from 25 (views, the consent version, 405 for five methods on every route, 404);
  - purge helpers: 4 tests;
  - all Vitest: 379.
- **e2e:**
  - `fake-door.spec.ts`: 19 tests. Each panel flow also checks its view body. A new test opens the parish, the concelho, the parish again, switches language, opens a land check, then the concelho again, and expects exactly three views. A reload counts again.
  - The dedupe test fails when I disable the dedupe.
  - The privacy test checks the mailto links.
- **Full public `test:all`:**
  - first run: 1 failure, the `i18n-theme` 404 described in section 2, fixed;
  - final run: **pytest 361, Vitest 379, e2e 245, no flaky tests**.
  - `deploy:preview` ran it again (same counts), with the deploy guard ok before and after the build.

## On the preview (live, no interception)
- **One page view on a phone profile, PT:** open the parish 170810, then the concelho 1708, then reopen the parish (no view), then click and sign up.
  ```
  POST /api/view {"source":"parish","lang":"pt","price_eur":19,"parish_code":"170810"} → 204
  POST /api/view {"source":"concelho","lang":"pt","price_eur":19,"parish_code":"1708"} → 204
  POST /api/click {"source":"parish","lang":"pt","price_eur":19,"parish_code":"170810"} → 204
  POST /api/interest {"email":"…", …} → 204
  ```
  No cookies were set.
- **The repeat sign-up** (the same test address as this morning) left one row, with `consent_text_version = 2026-12-11`.
- **`npm run interest:report -- --preview`** (before the purge demo):
  ```
  By source
    source     views   clicks   emails   clicks/views   emails/views   emails/clicks
    concelho       1        0        0           0.0%           0.0%               —
    parish         1        3        1         300.0%         100.0%           33.3%
  …
  Total: 2 views, 3 clicks, 1 email; clicks/views 150.0%, emails/views 50.0%, emails/clicks 33.3%
  ```
  Clicks exceed views on the preview only, for two reasons:
  - one click is from this morning's live test, before views existed;
  - my first live run right after the deploy hit the preview alias while it still served the previous bundle. That run sent a click but no view; seconds later the alias served the new bundle.
  
  Production starts with views and clicks together, at your deploy.
- **After the purge demo:** `Total: 2 views, 3 clicks, 0 emails`.

## Open points (not done now)
- **No rate limit** on `/api/click` and `/api/view`. At this traffic it isn't needed. It's a known limit: a script could inflate the counts. Watch for odd spikes by day or source in `interest:report`; Cloudflare's rate-limiting rules or a per-minute cap in D1 can come with the real backend.
- **The concelho panel's button:** keep it or drop it once the data is in, by source (`interest:report`, "By source").
- **Deleting emails is still a manual step:** run `npm run interest:purge` (and `-- --apply`) from time to time, and after launch delete all of them. A scheduled purge can come with the real backend.
- **What a view means:** a view counts a panel opened with the button in view, not a person. On phones the button is visible at every sheet snap, so a view does mean it was seen.
