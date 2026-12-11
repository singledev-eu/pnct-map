# Fake-door test: "Get the full land report: €19" (2026-12-11)

> **Update, same day:** follow-ups in [fake-door-followups.md](fake-door-followups.md): the contact link (point 1 below is done), panel views as the denominator, the consent version on repeat sign-ups, `interest:purge` for deletion, 405 on other methods, and the `?paid=1` preview retired.

## Pass mark

The owner's pass mark, set on 2026-12-11. Build the paid report only if, over the **first 4 weeks of production data** (from the production deploy that ships `/api/view`), **both** hold:

- **click/view rate ≥ 2%**: clicks on "Get the full land report: €19" per panel open (`clicks/views` in the "Total" line of `npm run interest:report`);
- **emails ≥ 20**: sign-ups with consent (`emails` in the same line).

Read the totals, not one source or day; the per-source rows show where the demand comes from (and whether the concelho panel's button earns its place).

## Summary

**Done**
- **What it is:** a button at the foot of the land check, parish and concelho panels: "Get the full land report: €19" (PT "Obter o relatório completo do terreno: 19 €"). Nothing is sold.
- **What happens on click:**
  - a fire-and-forget `POST /api/click`;
  - a dialog that says plainly that full reports aren't available yet;
  - one email when they launch, with an unticked consent box and a link to the new privacy note in About.
- **Backend:** Cloudflare Pages Functions in the same Pages project (`web/functions/api/`, same origin, only `/api/*` runs a Function) write to D1.
- **Where it's live:** public `main` (`7ed11a8`, `fe82db9`), pushed, and on the **preview: https://preview.pnct-map.pages.dev** (this deploy: https://4b5c9978.pnct-map.pages.dev).
- **Live test:** one real click and one real sign-up on the preview, read back with `interest:report -- --preview`. Production is **not** deployed.

**D1 databases** (IDs aren't secrets)
| database | binding | used by | ID |
|---|---|---|---|
| `pnct-interest` | `DB` | production deployments | `fce3d243-789e-4954-b605-6361fe994a34` |
| `pnct-interest-preview` | `DB` (`[env.preview]`) | preview deployments | `700d3f99-08a9-4aeb-b80d-d36fbbba0d82` |

Both are in WEUR, with migration `0001_fake_door.sql` applied.

**Reading the results** (from `web/`, with your own `wrangler login`)
```sh
npm run interest:report                        # production: counts only, never emails
npm run interest:report -- --export            # emails → .artifacts/interest/emails-YYYY-MM-DD.csv (gitignored, 0600); prints only path + count
npm run interest:report -- --preview           # the preview database (test data)
npm run interest:report -- --export --preview  # → .artifacts/interest/emails-preview-YYYY-MM-DD.csv
```

**Waiting on you**
1. **Contact address for the privacy note.** About had no contact address, so the note shows **`[TODO: contact address]`** (PT `[TODO: endereço de contacto]`) in `about.privacyContact` in `web/src/strings.en.ts` and `strings.pt.ts`. Give me the address and I'll make it a `mailto:` link. Your other correspondence uses contact@singledev.eu, if that's the one.
2. **Production deploy** of everything pending: `cd web && npm run deploy`. That includes the phone attribution fix, the deploy guard, the build temp-folder cleanup and this fake door.
   - The preview deploy has already applied `web/wrangler.toml` to the Pages project, so production gets the `pnct-interest` binding at that deploy.
   - Before you deploy, set the contact address (point 1).
3. **Deleting emails** is manual for now: after launch, on request, or 12 months after each sign-up. See "Open points".

---

## Backend

### Why Pages Functions, not a standalone Worker
The brief preferred Pages Functions, and I found no strong reason to switch.
- **Same origin:** no CORS and no extra domain.
- **The site stays static:** wrangler's generated routes include only `/api/interest` and `/api/click`, so every other request is served from assets without running a Function. I checked with `wrangler pages functions build`.
- **The existing `worker/` skeleton** (the Phase 0 Stripe checkout, not deployed) is a different concern. It would need its own route or domain, and it isn't needed for two inserts.

### Configuration
- `web/wrangler.toml` holds the project name `pnct-map` and `pages_build_output_dir = "dist"`.
  - `compatibility_date = "2026-10-12"`, kept from the project's existing settings. I downloaded them with `wrangler pages download config` first; the project had no bindings.
  - Top level: D1 `pnct-interest` (production). `[env.preview]`: D1 `pnct-interest-preview`.
  - Since this file exists, it's the project's configuration, and wrangler applies it on every `pages deploy`.
- The Functions live in `web/functions/api/{click,interest}.ts`. The deploy runs from `web/`, which is where wrangler looks for `functions/`.
- The logic is in `web/api/handlers.ts`: Request/Response only, no Workers-only APIs, so Vitest runs it in Node.

### Schema (`web/migrations/0001_fake_door.sql`)
- `clicks(id, ts, source, lang, price_eur, parish_code NULL)`.
- `interest(id, ts, email UNIQUE, source, lang, price_eur, parish_code NULL, consent_text_version)`.
- `CHECK` constraints for `source` (`check`, `parish`, `concelho`) and `lang` (`en`, `pt`); indexes on `ts`.
- `ts` is ISO 8601 UTC. `parish_code` is the DICOFRE (land check, parish panel) or the DICO (concelho panel): a public CAOP code.

### API
| | `POST /api/click` | `POST /api/interest` |
|---|---|---|
| body | `{source, lang, price_eur, parish_code?}` | `{email, source, lang, price_eur, parish_code?, consent: true, website: ""}` |
| success | 204, one row | 204, one row (email trimmed, lower-cased; `consent_text_version` set by the server) |
| duplicate email | — | the same 204; only `ts` is updated (`ON CONFLICT(email) DO UPDATE SET ts`), so nobody can learn who signed up |
| honeypot `website` filled in | — | fake 204, nothing stored |

Validation, in order:
1. `content-type` must be JSON (415).
2. The body must be ≤ 2 KB, by declared length or actual bytes (413).
3. It must be a JSON object (400 `json`).
4. Then the honeypot (interest only).
5. Then the fields: email (basic shape, ≤ 254), consent `=== true`, source and lang from their lists, `price_eur` a whole number from 1 to 999, `parish_code` 4 or 6 digits or absent.

Errors are `{"error":"<field>"}`, so the dialog can say which field. Every response has `cache-control: no-store` and no cookie.

**Privacy in the code:**
- No cookies, user IDs, IPs or user agents are stored.
- A database error logs only `api/<endpoint>: insert failed`, never the body or the email. A test checks this.
- `CONSENT_TEXT_VERSION = "2026-12-11"` must be bumped when the consent sentence changes.

**CSP:** `connect-src` already had `'self'`, so `web/public/_headers` is unchanged.

**Deploy guards with `functions/` present:** `check_deploy_target.mjs` → ok, `check_public_dirs.mjs` → ok (run by hand, and twice inside `deploy:preview`).

## UI

### Placement
- **The panel foot.** The button sits in a new foot (`.panel-cta`), a direct child of the panel after the scrolling body. It's always in view: on desktop at the bottom of the side panel, and on phones inside the bottom sheet at **every snap**.
  - At peek, the foot is the only exception to "peek shows one row". So the land check peek is now the summary row plus the button.
  - The sheet's own `padding-bottom: env(safe-area-inset-bottom)` keeps the button above the home indicator. The e2e checks this with emulated insets at peek, half and full.
- **Which panels:**
  - land check (`source: check`, the parish of the point);
  - parish panel (`parish`, DICOFRE);
  - concelho panel (`concelho`, DICO).
  - A check outside mainland Portugal gets no button: there's no land to report on.
- **Style:** accent fill and full width, like the app's other primary actions.

### The dialog (`web/src/fakedoor.ts`, `<dialog id="interest">`)
- **Text:**
  - Title: "Full land reports aren't available yet".
  - "We're checking whether people want them before making them. Nothing is for sale and there's nothing to pay."
  - One sentence on content: "A full report would put this map's land check facts together with more planning data for the place, in one document." It names no dataset and no date.
- **Email field:** `type=email`, labelled, `autocomplete=email`, max 254 characters, 16 px.
- **Consent:** an unticked checkbox, "Email me once when reports launch. Used only for this; deleted on request or after 12 months." The privacy link ("Privacy note") opens About over the dialog at `#about-privacy`, and the typed email stays.
- **Submit:**
  - It sends nothing without a valid email and the consent tick; each gives its own message.
  - Server errors: the `email` and `consent` codes get their own messages; anything else shows "That didn't go through. Check your connection and try again."
  - The typed email is never cleared on an error, and is kept in memory for the page view if the dialog is closed (never stored).
- **Success:** "Thanks, we'll email you once.", with a Close button.
- **Accessibility:**
  - `showModal()` makes the page inert, and a Tab and Shift+Tab trap cycles inside the dialog.
  - Esc closes it, and focus returns to the button.
  - Every control has a label. The honeypot is off screen, `aria-hidden` and `tabindex=-1`.
- **On phones:** the dialog's `max-height` subtracts both safe-area insets (`dvh`, with a `vh` fallback) and it scrolls inside. The e2e checks it stays within emulated iPhone insets.

### Privacy note (About, EN and PT)
A section `#about-privacy` covering:
- who runs the site (Mike Kostenko, singledev.eu) and a contact (**TODO placeholder**, see above);
- what's collected (email, which button, language, parish or concelho code, time; a click alone records the same without an email);
- why (one email at launch, and counting interest);
- how long (until launch and that email, 12 months at most, then deleted);
- how to ask for deletion;
- no tracking and no sharing.

**One deviation from "no tracking", to keep the note true.** The site already runs Cloudflare Web Analytics (cookieless) at build time. The note says so: "Visit counts come from Cloudflare Web Analytics, which sets no cookies." It also says the email is stored with Cloudflare, which hosts the site.

### Strings and glossary
- Every string is in `strings.en.ts` / `strings.pt.ts` (`ui.fakeDoor`, `ui.about.privacy*`). The UI-text guard passes.
- PT is European Portuguese (AO 1990): "e-mail", "Avisem-me", "informação de ordenamento do território", and "Obter o relatório completo do terreno", matching the existing "Obter o relatório da freguesia".
- New glossary rows: the button, the dialog title, planning data, email, notify me, the consent, privacy, and "no tracking, no sharing".
- The price comes from `Intl` (`PRICE_EUR = 19`): "€19" / "19 €".

## Tests

### Vitest: the handlers against a local D1 (`web/src/api.handlers.test.ts`, 25 tests)
- **Setup:** Miniflare (pinned `5.20261208.1`, a dev dependency) starts workerd with a D1 binding, the migration is applied, and the handlers and the two Function modules are called from Node.
  - Not `@cloudflare/vitest-pool-workers`: it doesn't support this repo's Vitest 5, as `worker/README.md` found.
- **Click:** a valid insert (with and without `parish_code`, the stored columns only), and a bad source, lang, price or parish code.
- **Interest:**
  - a valid insert (trimmed and lower-cased, consent version);
  - a duplicate (same 204, one row, only `ts` changes);
  - the honeypot (fake 204, nothing stored, even with an invalid rest);
  - consent false, missing or `"true"`;
  - bad emails (no @, no dot, a space, empty, a number, 255 characters), and exactly 254 characters accepted;
  - a bad source, lang or parish code.
- **Both endpoints:** oversize (actual and declared), wrong content type, non-JSON, an array, `null`, a string.
- **Failure:** a database error gives 500 and the console never sees the email.

### e2e: `web/tests/e2e/fake-door.spec.ts` (18 tests)
**`/api` is intercepted in Playwright (`page.route`), not served by `wrangler pages dev`, for three reasons:**
- the e2e server is `vite preview`, which has no Functions runtime;
- running `wrangler pages dev` with workerd and a local D1 in every e2e run would add a second server and a network download for what Vitest already covers against a real local D1;
- interception lets the tests assert the exact request bodies.

The full stack (Functions → D1) was checked on the deployed preview instead (below).

What the 18 tests cover:
- **The main flow:** phone 390×844 and desktop 1440×900 × EN and PT × land check, parish and concelho panels (12 tests). Each checks:
  - the button's text, and that it's fully in view;
  - click → the `/api/click` body;
  - the dialog title, the focused email field, and the unticked, labelled consent;
  - submit → the `/api/interest` body → the thanks message → close.
- **Esc and focus:** Esc closes and returns focus; the Tab trap both ways; the honeypot is unreachable.
- **Errors:** they show in the dialog and keep the email (bad email, no consent so nothing sent, a server 400).
- **Failures:** a server 500 gives the network message; an aborted `/api/click` still opens the dialog (fire-and-forget).
- **Privacy link:** it opens the note over the dialog; Esc closes only About.
- **Phone at 375×812 with emulated iPhone insets:**
  - the button is inside the sheet and above the home indicator at peek, half and full;
  - the dialog is within the insets, with the email field ≥ 16 px.

### Existing specs updated (`fe82db9`)
- `bottom-sheet.spec.ts`: the sheet body now ends at the panel's foot, which sits at the sheet bottom, and its last line scrolls into view above it.
- `landcheck.spec.ts`: the "one-row peek" check rounded each child's top into 10 px buckets. With the foot below, the peek moved up. The badge tops (734.6 and 736.3 px) then fell into different buckets, although all three centres are at 747 px. The check now requires every visible child's centre within 4 px. The peek row itself is unchanged.

### Invariants
- **Link snapshot:** 0 differences (Vitest).
- **Attribution:** complete; `mobile-attribution.spec.ts` passes.
- **`mobile-safari.spec.ts`:** passes.
- **`polish_shots.mjs`, before (`main` 2ee941e) vs after:** 42 of 62 images are pixel-identical. The 20 that differ are exactly the views with an open panel (concelho flat and 3D, parish flat, sheet full at 375/768/1440, light and dark), and only in the band where the foot sits. Pairs in `.artifacts/fake-door/pairs/`:
  - `375-light-parish-flat.png`
  - `375-dark-sheet-full.png`
  - `768-light-concelho-flat.png`
  - `1440-dark-concelho-flat.png`

  The full sets are in `.artifacts/fake-door/polish-before/` and `polish-after/`.

### Suite
**Public `test:all`:**
- First run: e2e had 2 failures, the two layout assertions above. Fixed in `fe82db9`.
- Final run: pytest 361, Vitest 364, e2e 244, no flaky tests.

Then `main` was fast-forwarded to `fe82db9` and pushed. `deploy:preview` ran `test:all` again (same counts), with the guard passing before and after the build.

## On the preview
**Deploy:** "Compiled Worker successfully", "Uploading Functions bundle", **https://preview.pnct-map.pages.dev** (https://4b5c9978.pnct-map.pages.dev).

**A real click and sign-up.** Playwright on a phone profile, no interception, parish panel in PT, email `fake-door-test@example.com` (a reserved test domain):
- `POST /api/click → 204`, `POST /api/interest → 204`;
- the thanks message showed;
- no cookies were set.
- Shots: `.artifacts/fake-door/preview/phone-pt-dialog.png` and `phone-pt-success.png`.

**Direct requests, none stored:**
| request | result |
|---|---|
| non-JSON | 415 |
| bad email | 400 `{"error":"email"}` |
| honeypot | fake 204 |
| 3 KB body | 413 |
| the home page | no `set-cookie` |

**`npm run interest:report -- --preview`:**
```
Fake-door results: pnct-interest-preview (preview: test data), counts only

By source
  source   clicks   emails   emails/clicks
  parish        1        1          100.0%

By language
  lang   clicks   emails   emails/clicks
  pt          1        1          100.0%

By price (EUR)
  price   clicks   emails   emails/clicks
  19           1        1          100.0%

By day (UTC)
  day          clicks   emails   emails/clicks
  2026-12-11        1        1          100.0%

Total: 1 click, 1 email, conversion 100.0%
```
- The honeypot and the invalid requests left nothing behind: one click, one email.
- The production database reads `Total: 0 clicks, 0 emails`.
- `--export --preview` wrote `.artifacts/interest/emails-preview-2026-12-11.csv` (1 email, mode 0600) and printed only the path and the count.

## Open points
- **Deleting emails:** there's no automatic deletion yet. Delete after launch, on request, or 12 months after a sign-up, for example with `npx -y wrangler@4.149.0 d1 execute pnct-interest --remote --command "DELETE FROM interest WHERE email = '…'"`. A scheduled purge can come with the real backend.
- **Other methods on the API:** `GET /api/click` answers 200 with the site's HTML. Pages falls through to the static assets for methods without a handler. It's harmless; a 405 handler can be added if you want it.
- **The old preview button:** the Phase 0 disabled "Get the parish report" preview (`?paid=1` only) is still there, so with that flag the parish panel shows both buttons. Retire `paid.ts` once the fake door is live, if you agree.
- **The price is fixed in code** (`PRICE_EUR` in `fakedoor.ts`), and every row records it. A price test (A/B) would need a second value and a way to pick it, which this slice doesn't do.
- **The open-a-plot to-do entry** went to the owner's to-do list, because this repo has no `docs/TODO.md`.
