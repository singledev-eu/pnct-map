# Layer stack spike ("Deconstruct" view for one freguesia)

Branch `feat/layer-stack`. A spike: not merged, not pushed, not deployed.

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
