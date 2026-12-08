# "Open in Google Maps" links (feat/google-maps-link) · released as 0.14.0 (2026-12-08)

Date: 2026-12-08. Worked unattended; the decisions below were mine. They're listed so you can overrule them.

## What was built

- **`web/src/gmaps.ts`**: the documented Maps URL
  `https://www.google.com/maps/@?api=1&map_action=map&center=<lat>,<lng>&zoom=<z>&basemap=satellite`.
  - `api=1` is always present.
  - Coordinates are rounded to 6 decimals, with no trailing zeros or `-0`.
  - The zoom is a whole number clamped to 0–21.
  - Nothing else goes in the URL: no selection, hash, language or referrer data.
  - `visibleCenter()` returns the ground point in the middle of the visible map and the zoom of the ground there. `viewUrl()` and `checkUrl()` build the two kinds of link.
- **Toolbar link**: a map-pin icon with a small arrow-out mark, at the end of the legend-header controls (PT | EN · theme · 3D · **pin**), in `controls.ts`.
  - It is an `<a>`, not a button, so a middle click, long press or "copy link" also gets the current view.
  - Accessible name and tooltip: "Open this view in Google Maps (satellite). It opens flat and north-up, in a new tab." / "Abrir esta vista no Google Maps (satélite). Abre sem inclinação e com o norte para cima, num novo separador."
- **Parish and concelho panels**: "Open in Google Maps (satellite) ↗" under the facts list, with the same tooltip and a visually hidden note for screen readers.
- **Land check panel**: the same link, right under the coordinates. It is centred on the checked point at Google zoom 17. It also appears for points outside the mainland (the link only carries coordinates).
- All links open with `target="_blank" rel="noopener noreferrer"`.

## Decisions

1. **What "visible centre" means**: the app's existing measured visible area (`checkArea()` → `landcheck.ts visibleArea`, the same one the land check crosshair uses).
   - It is the area under the toolbar, left of the desktop side panel, and above the phone sheet or legend, measured from the real element boxes.
   - That centre goes through `camera.ts groundOffset`, so with a tilted camera it is the ground actually drawn there, not `map.getCenter()`.
   - Before `start()` (no data yet) it falls back to `fitPadding`.
2. **Pitch also changes the scale**: in a tilted view the visible centre is usually above the container centre. That ground is farther away, so it is drawn smaller: by d / depth, i.e. a zoom change of log2(d / depth).
   - `visibleCenter` applies this, so a tilted 3D selection opens in Google at the scale of the ground in the middle of what you see. Example: a phone 3D parish selection at MapLibre zoom 9.49 gives Google zoom 10, not 11.
   - The hand-computed fixture: pitch 45°, d = 600, centre 150 px up → ground 200√2 px north, depth 800, zoom + log2(0.75).
3. **Bearing**: the visible-centre offset is turned by the bearing (fixture: 90°). Google gets no bearing. The documented URL has none, so it opens north-up, and the tooltip says "flat and north-up".
4. **Keeping hrefs current**: main.ts refreshes every `a[data-gmaps="view"]` on `moveend`, on window resize, when the panel or sheet resizes (ResizeObserver), and right before use (`pointerdown`, `focusin`, `click`, capture phase). This covers a sheet drag that doesn't move the camera, and a "copy link" from the context menu.
5. **Rounding**: `Math.round(z + 1)`, nearest zoom rather than floor, so the scale matches as closely as possible. Google's window is usually larger than our visible area anyway (no panel over it), so a round-down to "see everything" wasn't needed.
6. **Land check zoom 17**: a few streets around the point (checked: Monsanto village fills the view street by street).
7. **Tap targets** (phones and `pointer: coarse`):
   - Panel links are `inline-flex` with `min-height: 44px`.
   - The toolbar icon is a 44×44 box with −6 px margins, so the legend header keeps its height, and it still draws a 32 px circle on hover.
   - Both are asserted (≥ 44 px) in e2e.
   - Safe areas: the link sits inside the legend and the sheet, which already use `env(safe-area-inset-*)`. Nothing new is pinned to an edge.
8. **Phone legend spacing**: the extra icon made the phone legend header 49 px wider, with three effects:
   - at 360 px it ran into the zoom buttons;
   - at 320 px it ran off the screen (329 px wide);
   - at 390 px the expanded attribution beside it was squeezed to 49 px and wrapped off the top of the screen. The existing `mobile-attribution.spec.ts` caught this on the first full run.

   On phones (≤ 640 px) the settings now drop their dividers and use 2 px gaps. The legend is back to 277 px wide, as before the change, and the attribution gets 71–110 px. The three kinds of control (segmented, round, pill) still tell the concerns apart. `polish.spec.ts` now expects 3 dividers in the DOM (hidden on phones). **Please look at this on your phone**: it is a small visual change to the legend you already know.
9. **No CSP change**: `_headers` has no `navigate-to` (no browser enforces it anyway), and CSP doesn't govern opening a link in a new tab. The page's `Referrer-Policy: strict-origin-when-cross-origin` plus `rel="noreferrer"` sends Google no referrer.
10. **Strings**: `ui.gmaps.{label, view, check, note}` in `strings.en.ts` / `strings.pt.ts`. New glossary rows: "Abrir no Google Maps (satélite)", "esta vista / este local", "sem inclinação e com o norte para cima". "Google Maps" is a product name and is never translated. "separador" (not "aba") follows the existing glossary.
11. **Small refactor**: `camera.ts` now exports `TILE_SIZE`, `mercX/mercY/lngOf/latOf` and `eyeDistance`, which gmaps.ts uses. Their behaviour is unchanged.

## Zoom finding

**Google zoom = MapLibre zoom + 1 is correct.** It follows from the maths: MapLibre's world is 512 · 2^z px and Google's is 256 · 2^z px. I also checked it in Chrome by opening the generated URLs and comparing them with our map in the same 1221×677 window:

| Our view (MapLibre) | Generated URL | Comparison |
|---|---|---|
| Monsanto, z13 | `center=40.035023,-7.1149&zoom=14` | Relva → Lagar de Junho: **220 px** on ours, **219 px** on Google. |
| Alcains / Castelo Branco, z10 | `center=39.936313,-7.45&zoom=11` | Lardosa → Alcains, vertical: **138 px** on ours, **136 px** on Google. Lardosa is 9–10 px right of centre on both. |
| Land check, Monsanto | `center=40.039,-7.114&zoom=17` | Opens on Monsanto village, satellite, street level. |

- In every case Google kept the exact centre: it rewrote the address to `@40.035023,-7.1149,4947m/data=!3m1!1e3`, where `1e3` is satellite.
- Google centres on the full window (its left rail and search panel lie over the map), and so does our measurement, so centres agreed to within label-placement noise (a few px).
- Google didn't block the automation.
- Not checked against Google: the tilted case. Google can't show a tilt from this URL, so the only check is that the scale matches the ground in the middle; that maths is covered by the unit fixture.

## Visual check

`web/scripts/gmaps_shots.mjs` → `.artifacts/gmaps/`: 24 shots, phone 375×667 and desktop 1440×900 × light/dark × EN/PT × (toolbar, parish selected in 3D via search, land check near Monsanto `#chk=40.03900,-7.11400`). It prints the map centre and zoom next to every href. I looked at the shots:

- **Desktop**: the panel link sits under DICOFRE, in the accent colour; the pin icon sits after "3D" in the legend header in both themes.
- **Phone**: the land check link is under the coordinates once the peek is expanded. The parish link is under the facts in the half sheet. The legend header fits at 375 px with room beside the zoom buttons (after the spacing change in decision 8).
- First run: on phones the space before "↗" disappeared (flex drops it). Fixed with `column-gap`.
- Hrefs match expectations:
  - Desktop 3D parish: map centre 39.99487,-7.05215 z11.37 p50 → link 39.981775,-7.098418 z12. That is left of the panel, and slightly south because of the toolbar and pitch.
  - Phone 3D parish: 39.88434 → 40.009223 z10. That is well north, above the half sheet, and the zoom is one level lower for the farther ground.

## Tests

- **Vitest** `src/gmaps.test.ts`: 13 tests with hand-computed fixtures. They cover the exact URL, `api=1` and the parameter set, rounding, `-0`, the zoom clamp and +1 mapping, the land check URL, and the centre maths: panel, sheet, 45° pitch with scale, bearing 90°, and pitch with a centred area.
- **Playwright** `tests/e2e/gmaps-link.spec.ts`: 14 tests, desktop 1440×900 and phone 390×844, EN and PT. They cover the toolbar link, the parish panel link in 3D (pitch > 0), the land check link, and the concelho panel link.
  - Each checks the href, the new-tab attributes and the localized name or label, plus 44 px tap targets on phones.
  - The expected centre comes from MapLibre's own `map.unproject` of the visible area's middle (tolerance 2 px), so the test doesn't reuse the code it tests.
  - Only `waitForParishes` / `waitForParishView` are used, no `waitForTimeout`.
- **Link snapshot**: unchanged, 0 differences (the Idealista code is untouched).
- **Full suite** (`npm run test:all`): green on the second run: pytest **357 passed**, Vitest **325 passed** (24 files, the link snapshot included), Playwright **222 passed** in 8.6 min, no flaky tests.
  - The first run had 2 e2e failures, both caused by this change and fixed: `mobile-attribution.spec.ts` (the expanded attribution was squeezed by the wider phone legend, decision 8), and `polish.spec.ts` (it counted 2 dividers; there are now 3).

## Release

- Branch `feat/google-maps-link` was fast-forwarded into `main` (3ec87c5) after the full suite passed, and both are pushed.
- **Preview**: `npm run deploy:preview` (it ran test:all again: 357 / 325 / 222 passed, no flaky tests). Deployment `bc50844e`, https://preview.pnct-map.pages.dev (also https://bc50844e.pnct-map.pages.dev).
- **Remote e2e** against https://preview.pnct-map.pages.dev/: **222 passed** in 9.8 min, no flaky tests, including the 14 new Google Maps link tests.
- **Not deployed to production**, as asked. 0.14.0 stays "unreleased" in the CHANGELOG and is not tagged.
- To check on the phone: the pin icon in the legend; the legend without dividers; the link in a parish panel and in a land check (expand the peek); that Google opens in satellite at the place shown.

## Open questions

1. **Toolbar icon placement and the phone legend.** The icon is in the legend header (the settings row the brief calls the "toolbar controls"). On phones the sheet covers the legend while a panel is open, so there the panel link is the way in. Should it instead go in the top toolbar, next to "Check a spot"? That row is full on phones.
2. **320 px phones**: the legend still slightly overlaps the zoom buttons' column (right edge 285 px vs buttons at 276 px). The same overlap existed before this change, at the same legend width. Worth a separate fix (e.g. hide the "Legend" word below 340 px)?
3. **Google's own panel**: for a signed-in Google user, Maps opens with its search/recents panel over the left ~40% of the window. The centre is right, but it can sit near that panel's edge. The documented URL can't hide it.
4. **Concelho panel**: it uses the visible view, not the concelho's bounds, as the brief asked. After a fly-to that's the concelho anyway.
5. Should the land check link drop from Google zoom 17 to 16 on very rural points, where Google's 17 imagery is sometimes blurry?
