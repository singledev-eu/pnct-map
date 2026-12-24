# Fake-door switch (2026-12-24)

The demand test is now **off** in every build. Production (0.14.1) never had it; `main` did, so a deploy of `main` would have released it.

- **The switch:** `FAKE_DOOR` in `web/wrangler.toml`, `"0"` for production and for previews. The build reads the same line (`web/fakedoor-switch.ts` → `__FAKE_DOOR__` in `vite.config.ts`), and the Functions read it at run time, so the page and the API cannot disagree.
- **Off means:** no bar, no dialog, no `/api/*` request; `POST /api/{view,click,interest}` answers 404 like any unknown path, so nothing can be written to D1; About shows a short privacy note without the sign-up text.
- **Nothing left in the build:** its words live in `web/src/strings.fakedoor.ts` and its styles in `web/src/fakedoor.css`, both used only by an "on" build. `scripts/check_offer_absent.mjs` searches every off build for them and stops the deploy if it finds any.
- **To turn it on:** set both lines to `"1"`, commit, deploy. `check_fake_door.mjs` refuses a deploy with `FAKE_DOOR` set in the shell, so the committed file always decides.
- **Tests:** `npm run test:e2e` builds the site twice, `dist-fake-door/` (on, for `fake-door.spec.ts` and the bottom sheet) and `dist/` (off, everything else and `fake-door-off.spec.ts`). The deploy scripts build again, so neither test build is ever uploaded.
- **Unchanged:** the D1 databases, the migrations, the report and purge scripts.
