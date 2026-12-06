# Paid parish report: Phase 0

Date: 2026-12-06. Branch: `feat/paid-report-phase0` (from `main` at `cb87ad1`, 0.13.0). **Nothing was merged, pushed, deployed or uploaded.** No credentials were handled. Every payment call is in test mode or mocked.

**Summary.** The map stays free. The product is a PDF dossier for one parish, in EN and PT, pregenerated for all 3,049 mainland parishes. A full local run makes all **6,098 PDFs in 117 s** (Apple M3, 6 workers), **753 MiB** in total, with every hazard share computed exactly. Lemon Squeezy no longer takes new sellers. **Recommendation: Stripe Managed Payments** (merchant of record, €0.50 on a €5 EEA-card sale), **runner-up: Polar**. Verdict: **go for Phase 1**, on four conditions (see the end).

## Plan

I read the files listed in the prompt first. The plan followed from what they showed:

1. **Reuse the published data, don't recompute it.** The report reads the committed site files, so it says what the panel says:
   - `web/data/pnct-status.json` and `parishes_all.geojson`: names and the three-state PNCT status;
   - `protection.json`: the Natura share;
   - `services.json`: the nearest services, measured from the same main settlement;
   - `concelhos.json`: INE figures, câmara contacts and the PDM;
   - `shapes.json` through `scripts/polyline.py`: the Idealista URLs, which keeps the link invariant;
   - `landcheck.meta.json`: the ICNF citation and class labels.
2. **One new computation: the hazard shares.** Same method as `build_protected.py` (full-resolution CAOP in EPSG:3763), but over the ICNF raster. Each cell is weighted by its exact intersection area, so the result is a true area share and not a count of cell centres. Each parish checks itself against its own area.
3. **A typed, language-neutral model, then a localized view, then a layout-only template.** A value is either present or an explicit `missing` code with a reason, never `None` and never an estimate. The view resolves every string and number format (as the site's `Intl` does). The template only lays it out.
4. **Static map from CAOP alone.** The OpenFreeMap ToS rule out bulk tile collection (see the licences below).
5. **Keep the paid files out of the site.** They go to `data/reports/` (gitignored), never `web/public/` or `web/data/`.
6. **A Worker that does three things:** checkout, webhook, signed link. It stores four fields per order. The provider sits behind one module.
7. **A preview button only behind `?paid=1`, disabled.** EN/PT strings, glossary rows added.

The inputs I checked are `build_protected.py`, `build_hazard.py`, `landcheck_config.py`, `docs/nearby-services/DATA.md`, `build_concelhos.py`, `pnct_status.csv` + `pnct_status.py`, `ATTRIBUTION.md`, `panel.ts` (`showParish`), `links.ts`/`idealista.ts`, `_headers` and `analytics.ts`.

Two things they revealed that shaped the design:
- `services.json` and the topojson store parish codes as strings, and some CAOP codes contain letters (`0302FA`). The Worker therefore validates against the real code list and not `^\d{6}$`.
- Câmara contacts exist only for the 185 concelhos with PNCT parishes. The report says exactly that instead of "not found".

## 1. Payment providers (checked 2026-12-06)

Fees are for a €5.00 sale paid with a standard EEA card. Where a flat fee is in US cents, I convert at **1 USD = €0.86 (an assumption, not a quoted rate)**.

| | **Stripe Managed Payments** | **Polar** | **Paddle** | **Stripe + Stripe Tax** | Lemon Squeezy |
|---|---|---|---|---|---|
| Merchant of record (collects/remits EU VAT, invoices the buyer) | **Yes** (Stripe is the seller; plain Stripe is not) | **Yes** ("Polar invoices your customers directly as the Merchant of Record") | **Yes** ("Paddle as your Merchant of Record", files the returns; buyer invoice not stated) | **No.** You are the seller: register for OSS, file returns, issue every invoice | Yes, but **closed** |
| Fee on €5 | 1.5% + €0.25 (Payments) + 3.5% = **€0.50** | 5% + $0.50, plus 1.5% for non-US cards ≈ **€0.76** (Starter; paid plans from $20/month) | 5% + $0.50 ≈ **€0.68**; "bespoke pricing" under $10 | €0.325 + Tax 0.5% = **€0.35**, plus your invoicing/OSS cost | 5% + $0.50 + 1.5% intl |
| Payout to a PT bank | Stripe payouts in EUR (standard for PT accounts; not re-read on a page today) | Stripe Connect Express, PT supported; $13 minimum; 0.25% + $0.25 per payout, plus 0.25% cross-border | Not verified (payout page 404) | As Stripe | USD, $50 minimum, 1% |
| One-off digital goods / hosts the file | One-off yes; **no file hosting** (Lemon Squeezy's FAQ: Managed Payments has no digital fulfilment) | **Yes**: File Downloads benefit, signed expiring links (expiry and size limits not stated) | Not stated | No hosting | Yes (closing) |
| Hosted checkout, webhook signature | Stripe Checkout (hosted page); `Stripe-Signature: t=…,v1=…`, HMAC-SHA256 over `t.body`, 5-minute tolerance | Hosted checkout; Standard Webhooks (`webhook-id/-timestamp/-signature`, HMAC-SHA256 base64, 5 min) | Hosted checkout and payment links; `Paddle-Signature: ts=…;h1=…`, HMAC-SHA256 over `ts:body` | As Stripe | `X-Signature`, HMAC-SHA256 hex, no timestamp |
| Test mode | Stripe test mode (sk_test_, test cards, `stripe listen`) | Sandbox (`sandbox-api.polar.sh`) | Separate sandbox account, `_sdbx` keys | Same | Test mode, no downloads |
| KYC, sole traders | Eligibility review of business type and country. **PT is a listed seller country.** Individuals not addressed | KYC not detailed. Individuals OK "if Stripe Connect Express supports individuals in your country" | Personal and business details. **Live needs website/domain approval** | Stripe KYC (not re-read today) | ID check |
| Restrictions relevant to open-data reports | Product must be a "fully automated digital product". A downloadable-document tax code exists (`txcd_10503000`). Nothing on government data | AUP: "Polar serves software companies". Prohibits "Government Services" (undefined) and OSINT on personal data. **Ask first** | AUP page 404: **unverified** | Restricted-businesses list not read | Shutting down |

Sources (all requested 2026-12-06):
- **Stripe:** [pricing (PT)](https://stripe.com/pt/pricing) · [Tax pricing](https://stripe.com/tax/pricing) · [Tax supported countries](https://docs.stripe.com/tax/supported-countries) · [Managed Payments](https://docs.stripe.com/payments/managed-payments) · [its eligibility](https://docs.stripe.com/payments/managed-payments/eligibility) · [webhooks](https://docs.stripe.com/webhooks) · [Checkout](https://docs.stripe.com/payments/checkout)
- **Polar:** [fees](https://polar.sh/docs/merchant-of-record/fees) · [supported countries](https://polar.sh/docs/merchant-of-record/supported-countries) · [payouts](https://polar.sh/docs/features/finance/payouts) · [MoR introduction](https://polar.sh/docs/merchant-of-record/introduction) · [webhook delivery](https://polar.sh/docs/integrate/webhooks/delivery) · [file downloads](https://polar.sh/docs/features/benefits/file-downloads) · [acceptable use](https://polar.sh/docs/merchant-of-record/acceptable-use)
- **Paddle:** [pricing](https://www.paddle.com/pricing) · [signature verification](https://developer.paddle.com/webhooks/signature-verification) · [sandbox](https://developer.paddle.com/build/tools/sandbox). The acceptable-use and payout pages returned 404.
- **Lemon Squeezy:** [migration notice](https://docs.lemonsqueezy.com/migration) · [pricing](https://www.lemonsqueezy.com/pricing) · [fees](https://docs.lemonsqueezy.com/help/getting-started/fees)

Notes on the table:
- **Lemon Squeezy is out.** It stopped accepting new sign-ups on 2026-11-16 and stops processing on 2027-03-31. Its own pages point to Stripe Managed Payments. The ROADMAP named it, so this changes the plan.
- **Conflicting figures.** Stripe's pricing page says Managed Payments covers "mais de 75 países"; the docs say over 80.

**Hosting the file at the provider vs R2 + signed links.** Only Polar hosts files.

| | Provider hosts and delivers (Polar) | R2 + Worker signed link (built here) |
|---|---|---|
| Setup | One product per parish and language: 6,098 products and uploads, or one product with 6,098 benefit files. Neither fits a "pick a parish" checkout | One product; the parish travels in checkout metadata |
| Updates | Re-upload 6,098 files through the provider's API on every regeneration | One `rclone copy` of a new version prefix |
| Lock-in | Tied to Polar | Provider-agnostic (swap `worker/src/stripe.ts`) |
| Cost | Included | R2 and Workers free tiers at this volume (costs below) |

**Recommendation: Stripe Managed Payments + R2 signed links.**
- It's the cheapest merchant-of-record option on €5 (€0.50 vs ~€0.68–0.76).
- Portugal is a listed seller country.
- Stripe Checkout and its webhook scheme are the most documented. The skeleton already speaks Stripe in test mode, so Phase 1 is mostly enabling Managed Payments on the same integration.
- Risk: it's newer and runs an eligibility review, and the pages don't say whether an individual (trabalhador independente) qualifies. **Applying is the first by-hand step.**

**Runner-up: Polar** (merchant of record, PT payouts, Standard Webhooks). Ask its support first whether a data-report PDF fits "serves software companies" and isn't caught by "Government Services".

Paddle is third: bespoke pricing under $10, live domain approval, and an unread AUP. Plain Stripe + Tax is cheapest per sale but makes you the seller in 27 VAT jurisdictions, which defeats the point at €5.

### Portuguese side: **not tax advice**, questions to confirm with a contabilista

- **Activity.** You'd open an activity (início de atividade) at the Finanças as a trabalhador independente (category B). Ask which CAE/CIRS code fits selling a downloadable data report (an electronically supplied service), and how the simplified regime treats the income.
- **IVA with a merchant of record.** The MoR sells to the consumer and charges their country's VAT. You sell once per payout to the MoR (a B2B supply). Ask:
  - Is that supply outside Portuguese IVA when the MoR entity is outside Portugal (reverse charge / art. 6.º CIVA)?
  - Do you still need to be registered for IVA, or can you use the art. 53.º small-business exemption (threshold around €15,000 a year; confirm the current figure)?
  - Which invoice do you issue to the MoR per payout (fatura-recibo on the Portal das Finanças, or certified software)?
- **Without a MoR** (plain Stripe): every consumer sale needs a Portuguese invoice and OSS registration and returns. That's why a MoR is recommended at this price.
- **Also ask** about Segurança Social for trabalhadores independentes (the first-year exemption), and whether payouts in USD (Polar) change anything.

## 2. Licences for selling the report

| Source (used for) | Commercial redistribution in a paid PDF | Required attribution | Status |
|---|---|---|---|
| **CAOP 2025, DGT** (boundaries, area, map) | CC BY 4.0 per `ATTRIBUTION.md` (confirmed in October). **On 2026-12-06 the [CAOP page](https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop) and DGT's [Condições de utilização](https://www.dgterritorio.gov.pt/Condicoes-de-utilizacao) state no licence**. [dados.gov.pt's terms](https://dados.gov.pt/en/docs/terms/) default State data to CC BY 4.0 | "CAOP 2025 © DGT (CC BY 4.0). Informação geográfica cedida pela Direção-Geral do Território." | **Blocked for selling until re-confirmed** (the CAOP 2025 metadata record or a DGT email). Fine for Phase 0 |
| **ICNF wildfire hazard** (hazard shares) | geoCATÁLOGO terms ([catalogue](https://geocatalogo.icnf.pt/catalogo_tema5.html)): "gratuita e em regime de dados abertos", "podendo ser utilizada livremente". No non-commercial clause; per-layer exceptions possible | "ICNF, [camada], [URL], [data do descarregamento]" (printed in that form) | Allowed. Low risk; mention it in the RNAP email to ICNF |
| **EEA Natura 2000** (share, site names) | [EEA legal notice](https://www.eea.europa.eu/en/legal-notice): CC BY, "for commercial or non-commercial purposes" | EEA acknowledged in each copy | Allowed |
| **RNAP, ICNF** | [Service](https://sigservices.icnf.pt/server/rest/services/BDG/RNAP/MapServer) states only a copyright line, no licence | — | **Blocked: not included** (the report says so) |
| **INE** (concelho figures) | CC BY 4.0 per the [Catálogo de Publicações 2026](https://www.ine.pt/publicacoes/catalogo_en/index.html) ("devendo … ser claramente identificada a fonte"). The INE reuse page was in maintenance | "INE, <indicator, year, code>" per row, CC BY 4.0 | Allowed. Re-read INE's reuse page once it is back |
| **OpenStreetMap / ODbL** (facilities, road graph, drive times) | [ODbL](https://www.openstreetmap.org/copyright). A PDF is "usually" a [Produced Work](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline). The derived database is already public (`web/data/services.json`) | "© OpenStreetMap contributors", "available under the Open Database License", the full URL in print | Allowed |
| **SNS emergency list** | CC BY 4.0 per the [ACSS record on dados.gov.pt](https://dados.gov.pt/pt/datasets/caracterizacao-das-valencias-de-urgencia-1/). The SNS portal's own terms state none | "SNS (ACSS/DE-SNS), CC BY 4.0" | Allowed; a one-line confirmation from ACSS would remove the last doubt |
| **Câmara contacts, PDM links** | Facts and links published by public bodies; generic institutional contacts only; our own curation | Source line with the check date | Allowed |
| **OpenFreeMap / OpenMapTiles** (static map) | **Not used.** [OpenFreeMap ToS](https://openfreemap.org/tos/) (2026-11-24) allow commercial use but forbid automated collection beyond 3,000 tiles / 50 MB. OpenMapTiles design is CC BY 4.0 ([LICENSE](https://github.com/openmaptiles/openmaptiles/blob/master/LICENSE.md)) | n/a (the map is CAOP-only) | Not needed. A self-hosted planet file would be the route if a basemap is wanted later |
| PNCT (Portaria 208/2017, IEFP list) | Public legal and administrative documents | Cited with their dates | Allowed |
| Noto Sans | SIL OFL 1.1: embedding allowed (`scripts/reports/fonts/OFL.txt`) | Credited in the report | Allowed |

`data/ATTRIBUTION.md` **was updated**, with a new section "Paid parish report: commercial reuse". It records what's new: CAOP's licence is not stated on DGT's pages today, plus the ICNF wording, EEA's commercial clause, INE's 2026 statement, the OSM produced-work rule and the OpenFreeMap bulk limit.

## 3. Architecture

### PDF tool: **Typst** (the `typst` Python wheel, 0.15.2)

| | WeasyPrint (HTML/CSS) | ReportLab | **Typst** |
|---|---|---|---|
| Install with uv on macOS | `pip` works, but **import fails without Homebrew Pango/GLib** (`cannot load library 'libgobject-2.0-0'`, tried today) | Pure wheel | **Pure wheel**, no system libraries |
| PT accents, fonts | Good (system fonts or @font-face) | Manual TTF registration | Good. Fonts from a folder; `ignore_system_fonts` makes output machine-independent |
| Tables | CSS tables | Verbose code | Native `table()`, header repeats on page breaks |
| Map image | `<img>` | `Image` flowable | `image()` |
| Speed (trial: 3 pages, table, image) | not run | 0.17 s/file | 0.29 s cold. Reused compiler: fonts cached, **~0.1 s CPU per parish** in the real run, map and hazard included |
| Data/layout split | Jinja + HTML | Layout in Python | JSON in `sys.inputs`, layout in `report.typ` (data strings are never parsed as markup) |

Typst also gives **reproducible bytes** (a fixed timestamp gives the same SHA-256 on a rebuild; checked). Fonts are Noto Sans Regular/Bold/Italic (OFL), vendored in `scripts/reports/fonts/` (1.3 MB). The 117 MB upstream zip is too big to fetch in the pipeline.

### Static map

matplotlib/geopandas from full-resolution CAOP in EPSG:3763:
- the parish filled in the site's palette (PNCT teal, neutral slate, disputed amber with hatching);
- the concelho's other parishes, the neighbours, the concelho boundaries;
- a scale bar;
- an inset of mainland Portugal with a dot.

The image has no text except "km"/"m", so one PNG serves both languages. It's quantised to 64 colours, about 16 KB. The credit "Map drawn from CAOP 2025 © DGT (CC BY 4.0). No basemap tiles are used." sits under it.

### Delivery flow

```mermaid
sequenceDiagram
    participant B as Buyer (parish panel)
    participant W as Worker /api/*
    participant S as Stripe (MoR, hosted checkout)
    participant K as KV ORDERS
    participant R as R2 pnct-reports (private)
    B->>W: POST /api/checkout {dicofre, lang} (same origin)
    W->>W: check Origin, DICOFRE in codes.json, lang in {en, pt}, test key only
    W->>S: create Checkout Session (price, metadata: dicofre, lang, report_version)
    S-->>W: session id + url
    W-->>B: {url}
    B->>S: pays on Stripe's page (no card data on our site)
    S->>W: POST /api/webhook checkout.session.completed (Stripe-Signature)
    W->>W: verify HMAC + timestamp, payment_status = paid
    W->>K: put order:<session id> = {dicofre, lang, version, created}, TTL 90 days (idempotent)
    S-->>B: redirect to /report/?order=<session id>&lang=pt
    B->>W: GET /api/order/<session id>
    W->>K: get order (404 "pending" until the webhook lands; the page retries)
    W-->>B: links for EN and PT: /api/report/<token> (15 min, HMAC-signed)
    B->>W: GET /api/report/<token>
    W->>W: verify token signature + expiry
    W->>R: get reports/<version>/<lang>/<dicofre>.pdf (fallback: current version)
    R-->>B: PDF (attachment, private, no-store)
```

- **The order page re-mints tokens** for `DOWNLOAD_DAYS` (30). A buyer who comes back to the success URL gets fresh links. The session id (`cs_…`, long and unguessable) is the only key.
- **The receipt email** comes from the provider. A per-order link in that email needs either a provider field that accepts a custom URL or our own email. Our own email means storing an address for a short time, so that's an open question (below) and not built.
- **Provider-hosted delivery** was compared above. It's rejected for the pick-a-parish model.

### Storage and versioning

- **Keys:** `reports/<version>/<lang>/<dicofre>.pdf`, for example `reports/0.1.0/pt/050520.pdf`. Only the PDFs are uploaded. The maps are embedded and stay local.
- **Measured size:** EN 372.2 MiB + PT 380.7 MiB = **752.9 MiB** for 6,098 files, 107–152 KB each (median 126 KB). `data/reports/0.1.0/manifest.json` records every file's size and SHA-256.
- **Upload (the owner runs it):** rclone against R2's S3 API with an R2 API token scoped to the bucket. One wrangler call per file would mean 6,098 invocations.
  ```sh
  rclone copy data/reports/0.1.0 r2:pnct-reports/reports/0.1.0 --include "/{en,pt}/*.pdf" --transfers 16 --s3-no-check-bucket
  rclone check data/reports/0.1.0 r2:pnct-reports/reports/0.1.0 --include "/{en,pt}/*.pdf" --size-only
  # one file by hand: npx wrangler@4.149.0 r2 object put pnct-reports/reports/0.1.0/pt/050520.pdf --file data/reports/0.1.0/pt/050520.pdf --remote
  ```
- **Cleanup:** every uploaded regeneration gets a new `REPORT_VERSION`, so nothing is overwritten in place. The Worker serves the version bought and falls back to the current one if that version was removed. Keep the previous version for 30 days (the download window), then run `rclone purge r2:pnct-reports/reports/<old>`.

### Regeneration

All reports are regenerated, with a new `REPORT_VERSION`, when any of these change:
- CAOP (yearly);
- the ICNF hazard GeoTIFF (its pinned SHA-256);
- the EEA Natura release (yearly);
- INE estimates (June) or the housing/income tables;
- the OSM extract (choose a cadence, e.g. quarterly);
- the SNS list;
- `camaras.csv`;
- `pnct_status.csv` or a new IEFP list;
- the report text or template.

Each PDF prints its data dates and version. A full rebuild takes about 2 minutes.

**Pi source watcher (note only, no change made).** `ops/pi/source_watcher.py` already probes the hazard SHA and the blocked sources. It could also compare:
- the INE `fetch.json` periods;
- the CAOP download URL (HEAD / ETag);
- the Geofabrik extract date;
- the SNS export's SHA-256;
- the git log of `camaras.csv` / `pnct_status.csv`.

Any change would raise one "regenerate the parish reports" alert.

### CSP, `_headers`, About and privacy

- **CSP:** no change if the Worker runs on the same origin (route `pnct.singledev.eu/api/*`). `connect-src 'self'` covers the fetch, and the redirect to `checkout.stripe.com` is a top-level navigation, which CSP doesn't restrict. A separate `api.` host would need adding to `connect-src`. `Permissions-Policy: payment=()` stays: no Payment Request API on our page.
- **`_headers`:** add `/report/*` (the success page) with `Cache-Control: no-store`. `/api/*` responses come from the Worker, which already sends `no-store`, `X-Robots-Tag: noindex` and attachment headers.
- **Analytics:** Cloudflare Web Analytics doesn't record query strings (`analytics.ts`), so the `?order=` session id isn't collected. The `strict-origin-when-cross-origin` referrer policy keeps it out of outgoing referrers.
- **About / privacy draft (Phase 1, for the strings files):** "Parish report (paid): payment is handled by Stripe, the seller of record, under its privacy policy; this site never sees card details. For each order this site stores only the order number, the parish code, the language, the report version and the time, to hand out the download links, and deletes them after 90 days. No name, email or IP address is stored." Workers logs/observability should stay off, or be checked, before launch.

### Why not per-point reports in v0, and what "compare 2–3 parishes" would need

**Per-point reports were rejected** because the variants are endless (any click is a new report), so nothing can be pregenerated or reviewed. They would need:
- runtime PDF rendering inside a Worker (a JS/WASM PDF stack within CPU limits);
- the Python model ported to TypeScript: a second implementation of every fact, which is the "codec in two places" problem for all facts;
- runtime hazard and services lookups.

The parish is also the unit the PNCT benefits and the site's data use.

**Compare 2–3 parishes** can't be pregenerated (3,049 choose 2 is 4.6 million pairs). It would need:
- `build_reports.py` emitting each parish's model as JSON to R2 next to the PDF;
- a small comparison page composed in the Worker (`pdf-lib` runs there), merged with the single-parish PDFs;
- checkout metadata for up to three DICOFRE codes, and a price tier.

## 4. What was built

**Pipeline:**
- `scripts/hazard_shares.py`: the exact per-polygon class areas.
  - Cells cut by the boundary get shapely intersection areas, block-clipped for speed. The others go by their centre.
  - It raises if the weights don't add up to the polygon's area (relative 1e-9) or if the raster has an unknown value.
- `scripts/report_model.py` (typed model: `Field` = value or a `missing` code), `scripts/report_text.py` (EN/PT strings, missing reasons, checklist).
- `scripts/build_reports.py`: the view, the map, parallel workers, Typst rendering, manifest. Plus `scripts/reports/report.typ` and the fonts.
- `make reports` with `ONLY=`, `LIMIT=`, `JOBS=`; output in the gitignored `data/reports/`.

**Tests (pytest):**
- `tests/test_hazard_shares.py`: 10 tests on a hand-computed 4 × 4 raster (an offset rectangle, a triangle that halves the diagonal cells, a polygon running off the raster, a hole, a multipolygon, a tiny polygon, an irregular polygon's area identity, a bad value, the dataset window path, a rotated grid).
- `tests/test_report_model.py`: 34 tests covering the model and view for the three samples:
  - no bare `None` anywhere;
  - the status per sample;
  - links equal to `polygon_url` from `shapes.json`;
  - services and concelho figures equal to the site data;
  - missing values printed as "— (reason)";
  - both languages fully resolved;
  - attribution complete, RNAP absent;
  - the "not available" hazard path;
  - real hazard shares adding up to 100%.

**Cross-check over the full run:** summing each parish's class areas gives the same national totals as a raw count of mainland cells, **to 0.000% in all five classes**: 22,597.5 / 17,534.2 / 14,676.1 / 14,596.6 / 12,679.9 km².

**Worker:** `worker/`, TypeScript, `wrangler.toml` with placeholders only.
- The routes are as in the flow above. Phase 0 refuses a `sk_live_` key unless `ALLOW_LIVE = "yes"`.
- 20 Vitest tests:
  - the checkout form and its metadata;
  - input, Origin and live-key rejections;
  - webhook signature, wrong secret, tampered body, stale timestamp, rotation;
  - idempotency (one KV write for two deliveries);
  - unpaid sessions ignored, bad metadata;
  - order pending, paid and expired;
  - token expiry, forgery and foreign keys (R2 never touched);
  - the version fallback and a missing file.
- Every secret is generated inside the test.
- **Plain Vitest, not `@cloudflare/vitest-pool-workers`:** its 0.23.0 needs Vitest ^4.1 and bundles Wrangler 4.124.0, while the repo pins Vitest 5.0.3 and Wrangler 4.149.0. The code uses only Request/Response/WebCrypto, which Node 24 provides.
- `wrangler deploy --dry-run` bundles it to 39.9 KiB; nothing was uploaded.

**Web preview:**
- A disabled "Get the parish report" / "Obter o relatório da freguesia" section at the end of the parish panel, only with `?paid=1` (`web/src/paid.ts`, strings in `strings.en.ts`/`strings.pt.ts`, a style rule, a unit test).
- Without the flag nothing changes (checked in a browser: zero elements).
- Glossary rows added. The `ui-text.guard` test is green.

**Sample PDFs** (also in `data/reports/0.1.0/<lang>/`):

| Parish | Kind | EN | PT |
|---|---|---|---|
| 050520 União das freguesias de Monsanto e Idanha-a-Velha (Idanha-a-Nova) | PNCT, rural | `.artifacts/paid-report/050520-en.pdf` | `.artifacts/paid-report/050520-pt.pdf` |
| 160209 Dem (Caminha) | disputed (legal PNCT, not in the IEFP list) | `.artifacts/paid-report/160209-en.pdf` | `.artifacts/paid-report/160209-pt.pdf` |
| 110656 Arroios (Lisboa) | not PNCT, urban | `.artifacts/paid-report/110656-en.pdf` | `.artifacts/paid-report/110656-pt.pdf` |

Preview screenshots: `.artifacts/paid-report/preview-en.png`, `preview-pt.png`.

**What the samples show.**
- **Monsanto:** 36.8% low and 32.7% medium hazard, 20.9% high and 5.7% very high. Natura 0%. Three Idealista links: land and homes in the parish, plus the concelho page, because Idanha-a-Nova is PNCT throughout.
- **Dem:** 43.5% very high hazard. The disputed note with its three sources. No Idealista link, because it's not in the IEFP list and so has no search shape; the report says so.
- **Arroios:** 98.7% not classified (built-up). Contacts "not available (câmara contacts are curated only for concelhos with PNCT parishes)".

### Generation time and size

| | |
|---|---|
| Full run | 3,049 parishes × EN/PT = 6,098 PDFs in **117.3 s** wall (628.8 s CPU) on an Apple M3, 8 cores, 16 GB, 6 workers |
| Per parish | ~0.2 s CPU for the hazard shares, the map and two PDFs |
| PDFs | **752.9 MiB** (EN 372.2, PT 380.7); 107–152 KB each, median 126 KB |
| Maps | 47.9 MiB (local only; embedded in the PDFs) |
| Reproducible | yes (same inputs + `REPORT_DATE` give identical SHA-256) |

## 5. Costs

Assumptions:
- a €5.00 price including VAT, paid by a Portuguese buyer (23% VAT = €0.93 of it), with a standard EEA card;
- fees charged on the VAT-inclusive total;
- 1 USD = €0.86 (assumed).

Cloudflare figures are its published free tiers, not re-read today: R2 has 10 GB-month storage, 10 million reads a month and no egress fees; Workers Free has 100,000 requests a day; KV Free has 100,000 reads and 1,000 writes a day.

| Per sale | Stripe Managed Payments | Polar (Starter) | Paddle |
|---|---|---|---|
| Fee | €0.50 | ≈ €0.76 (+ payout fees ≈ 0.5% + $0.25 per payout) | ≈ €0.68 (unless bespoke) |
| You keep (after VAT and fee) | **≈ €3.57** | ≈ €3.31 | ≈ €3.39 |

| Per month (Managed Payments) | 10 sales | 100 sales | 1,000 sales |
|---|---|---|---|
| Gross | €50 | €500 | €5,000 |
| Provider fees | €5.00 | €50 | €500 |
| VAT remitted by the MoR (PT buyers) | ≈ €9.35 | ≈ €93.50 | ≈ €935 |
| R2: storage ~0.75 GB (×2 during a version change), downloads, egress | €0 (free tier) | €0 | €0 |
| Workers + KV (~33 order writes a day at 1,000 sales) | €0 (Free) | €0 | €0; Workers Paid ($5 ≈ €4.30) only if the limits are ever hit |
| **You keep, before income tax** | **≈ €35.65** | **≈ €356.50** | **≈ €3,565** |

Non-EEA cards cost Stripe 3.15% + €0.25 (+2% with currency conversion), so about €0.58–0.68 a sale under Managed Payments.

## 6. Open questions for you

1. **Price.** €3, €5 or €7? The costs above use €5. Below €5 the flat part of the fee (€0.25–0.43) bites.
2. **The checklist wording** (`scripts/report_text.py` `CHECKLIST`, EN and PT). It's a generic draft (câmara: PDM, REN/RAN, PIP, licence, fire rules, networks; lawyer: certidão permanente vs caderneta, charges, owners, taxes, PNCT conditions; before signing). Please review, ideally with the lawyer.
3. **EN + PT bundle or one language.** As built, the order page hands out both languages, matching "the site language, with a link to the other". Keep that, or sell one?
4. **The receipt-email link.** Rely on the success page plus the provider's receipt, or send our own email, which means storing an address briefly?
5. **Right of withdrawal.** EU buyers of digital content keep a 14-day right unless they expressly consent to immediate delivery and acknowledge losing it. Confirm that the provider's checkout collects that consent (most MoRs do).
6. **The PT text in general.** It follows the glossary, but a native read of the whole report is worth it before selling.
7. ~~**Seen on the way, not changed:** `web/src/hash.ts` accepts only all-digit parish codes (`^\d{6}$`), so CAOP codes with letters (e.g. `0302FA`) can't be deep-linked with `#f=`. A separate fix?~~ **Fixed 2026-12-06** (`fix/hash-letter-codes`, on `main`): `#f=` and shared shortlists accept the 18 letter codes, and their feature-state ids no longer collide (all Barcelos letter codes used to share id 302). See [paid-report-polish.md](paid-report-polish.md).

## Polish (0.1.1, 2026-12-06)

`REPORT_VERSION` 0.1.1 ([paid-report-polish.md](paid-report-polish.md)):

- The Summary states the PNCT result in words, in all three states.
- The hazard box no longer says the rules were "contested and suspended". Instead it cites the rule as it stands: Decreto-Lei 82/2021, art. 42 and 60, as amended by Decreto-Lei 56/2023. There the high and very high classes are only the *basis* for delimiting the APPS, and the building ban applies inside the APPS once delimited. It also cites Decreto-Lei 49/2022, art. 3: in 2022 the municipal PMDFCI hazard maps were kept in force, after municipalities contested the rules (the act's own preamble says so). Both texts were read in the Diário da República, and the acts are in the Sources table. The site's land check note says the same thing.
- Hyphenated place names no longer break across lines.

Full run: 125.7 s, 787 MiB.

## 7. What you must do by hand

1. **Provider:** apply for Stripe Managed Payments for a Portuguese individual or sole trader (KYC, bank account, product category "downloadable document"). If refused, ask Polar's support the AUP question and apply there.
2. **Finanças / contabilista:** the questions in the Portuguese section above; open the activity before the first live sale.
3. **CAOP licence:** get the CAOP 2025 metadata record, or an email from DGT, confirming CC BY 4.0. Optionally ask ICNF in the same email as RNAP whether the hazard map may be used in a paid product.
4. **Cloudflare (with your own `npx wrangler@4.149.0 login`):**
   - `npx wrangler@4.149.0 r2 bucket create pnct-reports`, keep it private (no public access, no r2.dev URL);
   - `npx wrangler@4.149.0 kv namespace create ORDERS`, paste the id into `worker/wrangler.toml`;
   - create an R2 API token scoped to the bucket, for rclone.
5. **Secrets** (from `worker/`):
   - `npx wrangler@4.149.0 secret put STRIPE_SECRET_KEY` (sk_test_ first);
   - `… secret put STRIPE_WEBHOOK_SECRET` (from the Stripe webhook endpoint pointed at `https://pnct.singledev.eu/api/webhook`);
   - `… secret put TOKEN_SECRET` (`openssl rand -hex 32`).
6. **Stripe test product:** one product and price, `STRIPE_PRICE_ID` in `wrangler.toml`.
7. **Upload:** `uv run make reports`, then the `rclone copy` / `rclone check` commands above.
8. **Route:** uncomment `routes` in `worker/wrangler.toml` (`pnct.singledev.eu/api/*`, zone `singledev.eu`) when deploying in Phase 1.
9. **Review:** the sample PDFs, the checklist, and the PT text.

## 8. Go / no-go for Phase 1

**Go**, on four conditions:
1. Stripe Managed Payments (or Polar) accepts a Portuguese sole trader for this product.
2. The CAOP licence is re-confirmed.
3. The contabilista confirms the IVA/activity set-up.
4. You sign off the checklist and the PT text.

The data side is ready. Every fact traces to a dataset with its date, missing values are explicit, the exact hazard shares are verified nationally, and a full regeneration takes two minutes.

Phase 1 work:
- turn on Managed Payments in the checkout;
- deploy the Worker and its route;
- add the `/report/` success page (strings, `_headers`, the About/privacy text);
- wire the button for real (still behind a flag at first);
- an e2e test of the flow in Stripe test mode;
- the Pi watcher's regeneration alert.

## Test results (2026-12-06, on the branch)

- `cd web && npm run test:all`: **pytest 346 passed, Vitest 300 passed (22 files, including the link snapshot: 0 differences), Playwright 205 passed in 15.3 min, no flaky tests**, exit 0.
- `uv run pytest -q` re-run after adding the last two model tests: **348 passed**.
- `cd worker && npm test`: **20 passed**; `npm run typecheck`: clean; `wrangler deploy --dry-run`: bundles (39.9 KiB), nothing uploaded.
- No link code changed. The link snapshot was not updated.
