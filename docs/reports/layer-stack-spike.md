# Layer stack spike ("Deconstruct" view for one freguesia)

Branch `feat/layer-stack`. Built as a spike; merged into `main` and released as 0.13.0 on 2026-12-05 ([release](0.13.0-release.md)). The rest of this report is the spike record as written.

## Plan

Written after reading `drill.ts`, `layers.ts`, `edges.ts`, `basemap.ts`, `theme.ts`, `panel.ts`, `main.ts`, the strings modules, `ui-text.guard.test.ts`, `public/_headers`, `tests/e2e/helpers.ts`, `scripts/settled.mjs` and `scripts/perf.mjs`.

### Sheets: offscreen MapLibre, but only where tiles are needed

The suggested approach holds, with three changes:

1. **Only two sheets need MapLibre.** The base plate (the parish land fill plus its outline) and the top cap (the boundary plus the name) come from `data.parishGeometry`, which we already have. They are drawn straight onto 2D canvases. Only Water and Roads & rail need vector tiles, so the offscreen map renders two sheets, not four.
2. **The projection is ours, not MapLibre's.** A pure Web Mercator fit (`fitSheet`: bounds, square size, padding → centre and zoom, 512 px world tiles like MapLibre) gives the centre and zoom. The offscreen map is created with exactly that centre and zoom (pitch 0, bearing 0), so its pixels line up with our own projection of the rings. The clip path and the 2D sheets therefore don't need the map at all, and the maths can be unit-tested.
3. **Render size vs zoom ("render plan").** OpenMapTiles drops detail at low zoom: minor roads come in at z13 and tracks/paths at z14. A large Alentejo parish (30 km across) fitted into a 1024 px canvas lands at about z11, which shows only the main roads. `renderPlan` therefore picks the container's CSS size so the fit lands at **z ≥ 13 where it can** (the container is capped at 2048 CSS px), and sets MapLibre's `pixelRatio` so the canvas still comes out at the target resolution (T = 1024 × min(devicePixelRatio, 2), capped at 1536). Line widths are given in output pixels and scaled by `cssSize / 1024`, so a road is equally thick on every parish. The cost is more tiles for big parishes (about 25 at z12–13 for 30 km). The report records this.

Offscreen map details:
- MapLibre 6.11.2 takes `canvasContextAttributes: { preserveDrawingBuffer: true }` (checked in the bundled `.d.ts`). With it, the canvas can be read after `idle`, without racing the compositor.
- The container is fixed-position off-screen (`left: -100000px`), not `display:none` (MapLibre needs a size), and `aria-hidden`. Options: `interactive: false`, `attributionControl: false`, `fadeDuration: 0` and `maxZoom: 18` (small urban parishes fit past z14; MapLibre overzooms the z14 tiles).
- The style has no background layer (the canvas clears to transparent) and only the `openmaptiles` source, copied from the main map's live style (`map.getStyle().sources.openmaptiles` = `{type: "vector", url: "https://tiles.openfreemap.org/planet"}`). It has no symbol layers, no sprite and no glyphs. **CSP:** TileJSON and tiles come from `tiles.openfreemap.org` (already in `connect-src`), the worker is the app's own (`worker-src 'self' blob:`), and the 2D canvases are never exported. **`_headers` stays unchanged.**
- Per sheet: make only its layers visible, wait for `idle` (25 s timeout), `drawImage` into the sheet's 2D canvas, clip with `destination-in` and the parish path (even-odd, MultiPolygon, holes), then check for ink. After the last sheet: `map.remove()`. The map lives only while it renders, so a theme switch re-renders with a fresh map, and closing mid-render cancels through a token and removes it.
- WebGL unavailable (the constructor throws, or `error` before `load`), or a timeout: the sheet shows "Could not be drawn". Never empty and never faked.

**No invented values:** after clipping, `hasInk` checks the pixels inside the parish. With no ink, the sheet keeps its glass plate and its chip says "Nothing mapped here". The check runs on what is drawn inside the parish, not on what is in the tiles (tiles cover the bounding box, not the parish).

**Sheets (bottom → top):**

| # | Sheet | Source | Drawing |
|---|---|---|---|
| 01 | Base | `parishGeometry` | land fill (PNCT teal tint for a PNCT parish, neutral otherwise: never PNCT colour for a non-PNCT or disputed parish, as with the slabs) + outline |
| 02 | Water | OMT `water` (fill), `waterway` (lines: river > canal > stream > ditch/drain) | offscreen map |
| 03 | Roads & rail | OMT `transportation` by `class`: motorway/trunk > primary > secondary/tertiary > minor/service/other > track/path (dashed); rail/transit dashed, darker | offscreen map |
| 04 | Outline | `parishGeometry` + name | boundary stroke + name (a place name: never translated) |

Every sheet also gets a faint translucent glass plate in the parish shape, with a soft shadow drawn in the canvas: CSS `filter` would flatten `preserve-3d`. Palettes: `STACK_PALETTES` (light/dark) in `layerstack.ts`, next to the layer specs that use them.

### The scene: CSS 3D in a modal `<dialog>`

- `<dialog>` + `showModal()` gives `aria-modal`, an inert background, focus containment and Esc (the `cancel` event) for free, as with About. It has `aria-labelledby` pointing to the parish name heading. On close, focus goes back to the Layers button (the button that opened it; if the panel re-rendered in the meantime, the panel's current Layers button).
- Stack: `perspective` on the scene and a `preserve-3d` stack at `rotateX(var(--rx)) rotateZ(var(--rz))`, 55° / −30°. Sheets sit at `translateZ(calc(var(--i) * var(--gap) + var(--lift)))`. The chips stand up facing the viewer (they undo `--rz`/`--rx`), so the text isn't foreshortened, and sit at the sheet's top-left corner, which the fit padding keeps clear of the parish.
- Each sheet is a `<button aria-pressed>`: focusable, with an accessible name ("Sheet 2 of 4: Water", plus the note). Hover or focus lifts it and highlights its chip; a click or tap pins the lift (on touch there is no hover).
- Horizontal pointer drag on the scene rotates `--rz`, clamped to −75°…+15°. The scene has `touch-action: pan-y pinch-zoom`, so pinch zoom and vertical scroll stay the browser's. A drag past 6 px swallows the click that follows.
- **Stack | Flat** toggle (two `aria-pressed` buttons). Flat is a CSS grid (4 in a row when wide, 2×2 on phones), with no transforms.
- `prefers-reduced-motion`: `layoutFor()` always returns flat, the toggle is hidden, nothing transitions and drag-rotate is off. This follows the media query live while the dialog is open.
- Phones: the dialog is `100vh` / `100dvh`, the controls clear `env(safe-area-inset-bottom)`, buttons are ≥ 44 px, and the viewport meta is untouched.
- Attribution in the dialog footer: Boundaries CAOP 2025 © DGT (CC BY 4.0) · OpenFreeMap · © OpenMapTiles · © OpenStreetMap, with links. The basemap credit links of `sheetCredit` move into a shared `basemapCredits()` in `panel.ts`, used by both.
- `data-stack-ready="true"` once every sheet is drawn (or has failed). Each sheet has `data-state` (`loading|ready|empty|failed`). Timing: `performance.mark("layerstack:open")` on click and `"layerstack:ready"` when done, plus `performance.measure("layerstack")`.

### Wiring

- `web/src/layerstack.ts`. Pure helpers: `fitSheet`, `renderPlan`, `projectArea`, `traceArea` (canvas path commands), `sheetLayers` (layer specs per sheet), `hasInk`, `layoutFor`, `stackZ`, `clampRotation`. The `LayerStack` class does the DOM, the offscreen map and the token.
- `PanelCallbacks.onLayers?(dicofre)`. `showParish` shows a "Layers" button (`data-testid="layers-button"`) when it is set. Concelhos and the land check get none.
- `main.ts`: creates the `LayerStack` in `start()`. A theme switch (`applyTheme`) calls its `setTheme`, which re-renders if open. A language switch calls `relabel()`. A selection change (hashchange, back button) closes it.
- Strings: a new `stack` table (`ts` binding) in `strings.en.ts` / `strings.pt.ts`. Glossary rows for layers, base, water, roads & rail, outline, stack, flat, back to map, nothing mapped here, could not be drawn.

### Tests and evidence

- Vitest `layerstack.test.ts`: the fit and render plan; `projectArea` + `traceArea` on a MultiPolygon with a hole (mock context); the per-sheet layer filters and that no sheet has symbol layers; `hasInk`; `layoutFor` with reduced motion; `stackZ` and the rotation clamp.
- Playwright `layer-stack.spec.ts`: open from a parish → `data-stack-ready` → 4 sheets and 4 chips; Esc closes and focus returns; Flat toggle; reduced motion opens flat with no toggle; a phone viewport fits and has 44 px buttons; no console errors.
- `scripts/layerstack_shots.mjs` → `.artifacts/layer-stack/`; `scripts/layerstack_perf.mjs` (the `perf.mjs` profile: Pixel 7, Fast 3G, 4× CPU; and desktop unthrottled), which also opens and closes the dialog 10 times and collects WebGL console warnings.

## What was built

A **Layers** button in the parish panel (parishes only) opens a full-screen dialog titled with the parish name. It shows four sheets, bottom to top: **01 Base**, **02 Water**, **03 Roads & rail**, **04 Outline** (the boundary plus the name).

- **Stack** (default): CSS 3D, tilted 55° and turned −30°. A sideways drag turns it (−75°…+15°). Hover or keyboard focus lifts a sheet and highlights its chip; a click or tap (or Enter) keeps it raised. The numbered chips stand up facing the viewer.
- **Flat**: four sheets side by side (2×2 below 900 px), and the only layout under `prefers-reduced-motion`. In that case the toggle is hidden, nothing animates and there is no drag-rotate.
- **Back to map** or Esc closes it, and focus returns to the Layers button. A theme switch while it is open redraws the sheets in the new palette; a language switch relabels it. Another selection (the back button, a link) closes it.
- The footer carries the drag hint, a detail note (water and roads come from OSM via OpenMapTiles at the detail of the map at this scale) and the credits: CAOP 2025 © DGT (CC BY 4.0), OpenFreeMap, © OpenMapTiles and © OpenStreetMap, with links. The credits come from the same `basemapCredits()` as the phone sheet credit.
- `data-stack-ready="true"` on the dialog, `data-state` per sheet (`loading|ready|empty|failed`), and `performance.measure("layerstack")` from the click to the last sheet drawn.

The code follows the plan above, with two changes found while building it:
- **Chips are pushed towards the viewer** (`translateZ(1.6 × gap)` after undoing the tilt). Otherwise the plane of the sheet above cut through a long chip such as "03 Estradas e ferrovia" at 375 px.
- **The phone stack is shifted right** (`--shift: 9vw`). Turned −30°, the sheets' top-left corners, where the chips sit, swing past the left edge.

Files:
- `web/src/layerstack.ts` + `layerstack.css`: the module.
- `panel.ts`: `onLayers`, the button, `basemapCredits()`.
- `main.ts`: wiring; `MapLibreMap` is injected, so the module needs no MapLibre import at runtime.
- `strings.ts` / `strings.en.ts` / `strings.pt.ts`: the `stack` table, bound as `tl`.
- `docs/i18n-glossary.md`: 8 rows.

**Untouched:** `_headers` (CSP), the link code and its snapshot (0 differences, the Vitest snapshot passes), `index.html`, the viewport meta, and dependencies.

### Parishes and shots

The three parishes I picked:
- **dense urban: Santa Maria Maior, Lisboa (110665)**. Its CAOP polygon takes in a strip of the Tejo, so the Water sheet is mostly river: that is the data, not a bug.
- **rural interior PNCT: Mértola (020904)**, about 30 km across, which exercises the render plan.
- **coastal and river: Vila Nova de Milfontes (021111)**, with the coast and the Mira estuary.

Shots are in `.artifacts/layer-stack/` (gitignored), from `node web/scripts/layerstack_shots.mjs` with the preview server on :4173:
- `{lisboa,mertola,milfontes}-{stack,flat}-{light,dark}-{1440,375}.png` (24 files; 1440 px in EN, 375 px in PT);
- `hover-milfontes-{light,dark}-1440.png` (02 Water lifted, its chip highlighted);
- WebKit findings: `webkit-021111.png`, `min-webkit.png`, `min-chromium.png`;
- timings: `perf.json`.

## Timings

`node web/scripts/layerstack_perf.mjs --runs 3 --cycles 10`. The click is made once the map is loaded and idle; the time runs from the click to the last sheet drawn (`performance.measure`). The phone profile is the same as `perf.mjs`: Pixel 7, DevTools Fast 3G (562.5 ms latency, 180 kB/s), 4× CPU, cache disabled.

| | Lisboa (Santa Maria Maior) | Mértola | V. N. de Milfontes |
|---|---|---|---|
| phone, throttled (median of 3) | **3.31 s** | **2.40 s** | **2.34 s** |
| desktop, unthrottled (median of 3) | 0.27 s | 0.19 s | 0.20 s |
| tiles the stack fetched | 4 | 9 | 20 |
| reopen, cache warm (median of 10) | 0.15 s | 0.13 s | 0.13 s |

- The phone time is mostly latency: TileJSON plus tiles at 562 ms each, then two sheet renders at 4× CPU. Lisboa is the slowest despite the fewest tiles: its tiles are the densest (z15–16 overzoom of the z14 tiles) and its sheets have the most lines.
- The desktop runs were not cache-disabled, so their tiles partly come from the cache the main map had just filled. Read them as "CPU only".
- The throttled phone is Chromium on a Mac GPU with a CPU throttle, not a real phone GPU. Real numbers need the device.

### WebGL

- **10 opens and closes per run (18 runs): no hidden map left behind** (`.ls-offscreen` count 0), the main map's GL context never lost, and **0 WebGL context warnings** ("too many active contexts" or "context lost"). The hidden map exists only while it renders (about 0.1–3 s) and is removed at once, also when the dialog closes mid-render (the render token).
- In the headless-shell probe (not the full Chromium the perf script uses), Chrome on macOS logged `GL Driver Message … GPU stall due to ReadPixels` 4 times per open. That is the WebGL → 2D `drawImage` readback: a performance note, not an error, and the e2e suite doesn't flag it. A future version could avoid it by drawing each sheet with its own small map, but readback is inherent to the canvas approach.
- `preserveDrawingBuffer: true` is set through `canvasContextAttributes` (MapLibre 6.11.2). It is needed for the readback after `idle`.

### Safari / WebKit: inconclusive, check on the phone

> **Update 2026-12-05 (after the 0.13.0 release):** checked on the iPhone, the 3D stack renders correctly in iOS Safari. The flat rendering below is a headless-WebKit limitation only.

- The data side works in Playwright WebKit 26.6: all four sheets are drawn, in about 0.4 s on desktop.
- **The 3D scene renders flat there**: all four sheets in one plane, and the chips squashed. A minimal textbook `preserve-3d` page (four divs at `translateZ`, no app code) renders flat in the same headless WebKit as well (`min-webkit.png` vs `min-chromium.png`), and WebKit's computed transforms on the real page are correct. So this is the headless harness (no accelerated compositing), not evidence about Safari. **The real check is on the iPhone.** If Safari does flatten it, the fallback is already there: Flat. A "stack unsupported" detection could force it.

## Test suite

`npm run test:all` on the final code: **pytest 304 passed, Vitest 298 passed** (19 new in `layerstack.test.ts`; the UI-text guard and the link snapshot are green), **Playwright 205 passed, 0 flaky** (7 new in `layer-stack.spec.ts`). Playwright WebKit 26.6 was installed into `web/node_modules` for the Safari check (gitignored; the suite still runs Chromium only).

## What to look at on the phone

After a preview deploy (not done: you asked for none) or on the dev server over the LAN:
1. Select a parish, then **Camadas**: does the stack come up in 3D on iOS Safari, or flat? (This is the open WebKit question above.)
2. Do sheets lift on tap, does a sideways drag turn the stack, do vertical scroll and **pinch zoom** still work over the scene?
3. Are the chips readable (they are 3D-transformed text: is it sharp on Retina?), and are any cut at the left edge?
4. Time from the tap to the sheets on mobile data (the throttled profile says about 2.5–3.5 s).
5. Do the safe-area insets clear the footer credit and the Back to map button (home indicator, notch)?
6. Switch the iPhone to dark mode with the dialog open: it should redraw in the dark palette.
7. Reduce Motion on (Settings → Accessibility → Motion): Flat only, no toggle.

## Not verified

- **"Nothing mapped here"** is implemented (the pixel check inside the parish, `hasInk`, unit-tested) but none of the three parishes triggered it: all have mapped water and roads. Likewise **"Could not be drawn"** (no WebGL, a timeout) wasn't forced in a browser.
- Tile detail on big parishes: Mértola fits at about z12 (the 2048 px container cap), so OpenMapTiles leaves out minor roads and tracks. The footer says so; a higher cap means more tiles.

## Open questions

- **Next sheets.**
  - Buildings: OMT `building` comes only from z14, so it works for urban parishes and gives nothing (an honest "nothing mapped here") for big rural ones.
  - Green: OMT `landcover`/`park`.
  - Protected areas: our `protected.topo.json`, cut to the parish, is the most on-mission sheet. It fits the 2D path (no tiles, exact geometry), and its shares are already computed.
  - Wildfire hazard: the overlay tiles could be drawn into a sheet, but the hazard *value* rule (25 m cells, never the display tiles) means it can only be a picture with the same disclaimer.
- **Cascade:** cheap to add (another transform per sheet in `stackTransform`), but it adds a third layout to test. I'd wait for phone feedback on Stack vs Flat first.
- **Aerial imagery:** a DGT Phase 0 (licence and terms for the orthophotos, and whether they can be fetched from the browser under our CSP) is worth it only if aerial is the sheet you want most. It is the most striking sheet in the reference, and it is also the only one with an open licensing question.
- **CSS 3D vs three.js:** in Chromium, CSS 3D is good enough. The sheets are crisp (each canvas is 1024–1536 px), there is no z-fighting once the chips are pushed forward, and it adds no dependency. three.js would bring real depth sorting, lighting and smooth orbit controls, but about 150 kB gzipped and a second WebGL context alive while the dialog is open. Only worth it if the iPhone check shows Safari can't do the CSS stack.

## Recommendation

**Rework lightly, then ship. Don't drop it.** The pipeline (the hidden map, clipping, the honest empty states, no CSP change) is sound, fast on desktop and acceptable on a throttled phone. Before shipping:
1. Check iOS Safari on the phone. If 3D is flattened, detect it and default to Flat there.
2. Add the protected-areas sheet: it ties the view to what the site is about.
3. Decide whether the 2–3.5 s phone wait needs a progressive reveal (the 2D sheets are drawn at once; the tile sheets say "Drawing…" until ready, which already works).
