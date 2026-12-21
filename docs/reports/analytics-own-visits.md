# Own visits out of the analytics (2026-12-21)

The new analytics loading is on the preview site. Production is unchanged and waits for your go. The work is on `fix/analytics-own-visits` (local; not merged or pushed).

**Before you say go:** production still runs 0.14.0 (`5ef42c1`). Deploying this branch also releases everything merged since, including the "Get the full land report: €19" test, which you were still to approve.

## What changed
- **Beacon:** the app adds it, once per page load. It is skipped when `navigator.webdriver` is true or localStorage `pnct-map:no-analytics` is `1`.
- **Opt-out links:** `?analytics=off` sets the flag and `?analytics=on` removes it. A message shows for 5 seconds (EN or PT) and the parameter leaves the URL; the path, other parameters and `#…` stay.
- **Token and CSP:** the token still comes only from the build environment. The CSP rules are unchanged.
- **Playwright:** `cloudflareinsights.com` is blocked in the shared fixture, in the 3 tests that open their own context, and in 28 scripts (26 in `web/scripts`, 2 in `promo`). A new test fails if a future one forgets.
- **Docs:** README, CLAUDE.md, changelog and glossary.

## Tests
- pytest 361, Vitest 380 and e2e 249 passed, with no flaky e2e tests.
- One Vitest camera test timed out while all suites ran at once. It isn't related to this change, and Vitest then passed three times in a row on its own.
- On the preview: 25 e2e tests passed, including the 4 new analytics ones.
- With Cloudflare's real beacon script on the preview and its reports intercepted, a normal visitor sent one report; automated and opted-out browsers sent none.

## Preview
https://preview.pnct-map.pages.dev (deployment `9a6da341`, commit `d3dd713`)

## Decisions
- `?analytics=off` also leaves out the visit that opens it; `?analytics=on` counts that visit.
- If the browser blocks storage, the message says the choice couldn't be saved.
- e2e now builds with a made-up token, so the suite tests the beacon code. Never deploy that build; the deploy scripts always rebuild with the real token.
- I ran the suites in parallel, then the same guards, build and upload as `deploy:preview`, without its second run of the suite on the same commit.
- Not merged into `main`, so that production stays your decision.

## Limits
- The opt-out is per browser and per address: preview and production need it separately. Clearing site data removes it, and Safari can drop it after 7 days of use without a visit.
- It covers Cloudflare Web Analytics only. Your own panel views and clicks still count in the €19 test (`/api/view`, `/api/click`).
- Visits already recorded stay in Cloudflare's figures.

## What you need to do
1. On your phone, open https://preview.pnct-map.pages.dev/?analytics=off and check the message.
2. Decide on production: this branch with the €19 test, or only the analytics change on top of 0.14.0, which needs a separate branch that I can prepare.
3. To release this branch with the €19 test:
```sh
cd ~/web_repos/pnct-map
git switch main && git merge --ff-only fix/analytics-own-visits && git push
cd web && npm run deploy
```
4. After the production deploy, open https://pnct.singledev.eu/?analytics=off once in every browser you use.
