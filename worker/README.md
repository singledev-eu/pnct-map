# pnct-report Worker (Phase 0 skeleton, not deployed)

The paid parish report's backend: hosted checkout, signed webhook, short-lived download links to a
private R2 bucket. Design, provider choice and the owner's to-do list: [docs/reports/paid-report-phase0.md](../docs/reports/paid-report-phase0.md).

```sh
cd worker && npm ci
npm test            # Vitest in Node with in-memory R2/KV fakes and a mocked Stripe API (secrets generated per test)
npm run typecheck
npm run gen:codes   # refresh src/codes.json (accepted DICOFRE codes) after a CAOP update
npx -y wrangler@4.149.0 deploy --dry-run --outdir /tmp/pnct-report-dist   # bundle check only; uploads nothing
```

Not `@cloudflare/vitest-pool-workers`: its current release (0.23.0) needs Vitest ^4.1 and bundles Wrangler
4.124.0, while this repo pins Vitest 5.0.3 and Wrangler 4.149.0. The Worker uses only Web-standard APIs
(Request/Response, WebCrypto), which Node 24 provides, so plain Vitest exercises the same code.

Secrets (the owner runs these; never commit a value): `STRIPE_SECRET_KEY` (sk_test_ in Phase 0; a live key is
refused unless `ALLOW_LIVE = "yes"`), `STRIPE_WEBHOOK_SECRET`, `TOKEN_SECRET`, each with
`npx wrangler@4.149.0 secret put <NAME>`.
