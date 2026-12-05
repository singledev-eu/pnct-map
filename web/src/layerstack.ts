/**
 * The layer stack ("Layers" in the parish panel): one parish taken apart into thin themed sheets,
 * shown as an exploded 3D stack (CSS 3D) or side by side ("Flat"; the only layout under
 * prefers-reduced-motion). Bottom to top: the base plate (the parish's land), water, roads & rail,
 * and the outline with the parish name.
 *
 * The base plate and the outline are drawn from the display geometry (data.parishGeometry) straight
 * onto 2D canvases. Water and roads come from the basemap's own vector tiles (OpenMapTiles, the
 * main map's `openmaptiles` source): a hidden MapLibre map, alive only while it renders, draws each
 * of those sheets in turn; its canvas is copied into the sheet and clipped to the parish. The
 * projection is ours (fitSheet, Web Mercator with 512 px tiles like MapLibre), and the hidden map is
 * created at exactly that centre and zoom, so its pixels line up with the clip path.
 *
 * Nothing is invented: a sheet with nothing drawn inside the parish keeps its glass plate and says
 * "Nothing mapped here"; one that could not be drawn says so.
 */
import type { ExpressionSpecification, LayerSpecification, Map as MapLibreMap, MapOptions, SourceSpecification } from "maplibre-gl";
import "./layerstack.css";
import type { Area, Bounds, Parish } from "./data";
import { basemapCredits, h } from "./panel";
import { tl } from "./strings";
import type { Theme } from "./theme";

// ---- geometry ----------------------------------------------------------------------

export type Point = [number, number];
export type Ring = Point[];

/** Web Mercator, as a share of the world (0–1). */
export const mercX = (lng: number): number => (lng + 180) / 360;
export const mercY = (lat: number): number => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const unmercY = (y: number): number => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/** MapLibre's world size at zoom 0, px. */
const TILE = 512;

export interface SheetFit {
  /** Square canvas side, px. */
  size: number;
  center: Point;
  /** The MapLibre zoom that gives this scale on a canvas of `size` CSS px. */
  zoom: number;
  /** World size in px (TILE · 2^zoom). */
  scale: number;
  /** Centre in Mercator units. */
  cx: number;
  cy: number;
}

/** `bounds` fitted into a `size` px square with `pad` px on every side, pitch 0, bearing 0. */
export function fitSheet(bounds: Bounds, size: number, pad: number): SheetFit {
  const [x0, x1] = [mercX(bounds[0]), mercX(bounds[2])];
  const [y0, y1] = [mercY(bounds[3]), mercY(bounds[1])]; // north is the smaller y
  const span = Math.max(x1 - x0, y1 - y0, 1e-12);
  const scale = (size - 2 * pad) / span;
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return { size, center: [cx * 360 - 180, unmercY(cy)], zoom: Math.log2(scale / TILE), scale, cx, cy };
}

/** A lng/lat position in canvas px for `fit`. */
export const projectPoint = (fit: SheetFit, lng: number, lat: number): Point => [(mercX(lng) - fit.cx) * fit.scale + fit.size / 2, (mercY(lat) - fit.cy) * fit.scale + fit.size / 2];

/** Every ring (outer rings and holes, all polygons) of `area`, in canvas px. Filled even-odd, holes stay holes. */
export function projectArea(area: Area, fit: SheetFit): Ring[] {
  const polygons = area.type === "Polygon" ? [area.coordinates] : area.coordinates;
  return polygons.flatMap((polygon) => polygon.map((ring) => ring.map(([lng, lat]) => projectPoint(fit, lng, lat))));
}

type PathTarget = Pick<CanvasRenderingContext2D, "beginPath" | "moveTo" | "lineTo" | "closePath">;

/** Traces `rings` as one path (fill it with "evenodd"). */
export function traceArea(ctx: PathTarget, rings: Ring[]): void {
  ctx.beginPath();
  for (const ring of rings) {
    if (ring.length < 3) continue;
    ctx.moveTo(ring[0][0], ring[0][1]);
    for (let i = 1; i < ring.length; i++) ctx.lineTo(ring[i][0], ring[i][1]);
    ctx.closePath();
  }
}

/** Even-odd point-in-polygon over all rings. */
export function insideRings(rings: Ring[], [x, y]: Point): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

const ringArea = (ring: Ring) => {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return a / 2;
};

/**
 * Where the name goes: the centroid of the largest ring if it is inside the area, else the inside
 * point (on a 15×15 grid over that ring's box) nearest to it.
 */
export function labelPoint(rings: Ring[]): Point {
  let best = rings[0];
  for (const r of rings) if (Math.abs(ringArea(r)) > Math.abs(ringArea(best))) best = r;
  const a = ringArea(best);
  let [cx, cy] = [0, 0];
  for (let i = 0, j = best.length - 1; i < best.length; j = i++) {
    const f = best[j][0] * best[i][1] - best[i][0] * best[j][1];
    cx += (best[j][0] + best[i][0]) * f;
    cy += (best[j][1] + best[i][1]) * f;
  }
  const c: Point = a ? [cx / (6 * a), cy / (6 * a)] : best[0];
  if (insideRings(rings, c)) return c;
  const xs = best.map((p) => p[0]);
  const ys = best.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let pick: Point = best[0];
  let dist = Infinity;
  for (let i = 1; i < 15; i++) {
    for (let j = 1; j < 15; j++) {
      const p: Point = [x0 + ((x1 - x0) * i) / 15, y0 + ((y1 - y0) * j) / 15];
      const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
      if (d < dist && insideRings(rings, p)) [pick, dist] = [p, d];
    }
  }
  return pick;
}

// ---- render plan -------------------------------------------------------------------

/** Share of the sheet left empty on each side (the chip sits in the top-left corner). */
export const PAD = 0.08;
/** Below this zoom OpenMapTiles leaves out minor roads (z13) and tracks and paths (z14). */
export const DETAIL_ZOOM = 13;
/** Largest hidden-map container, CSS px: caps the tiles a big parish loads. */
export const MAX_CSS = 2048;

/** The sheets' canvas side in px: 1024 × the screen's pixel ratio (at most 2), at most 1536. */
export const targetPx = (dpr: number): number => Math.min(1536, Math.round(1024 * Math.min(Math.max(dpr || 1, 1), 2)));

export interface RenderPlan {
  /** Output canvas side, px. */
  px: number;
  /** Hidden map container side, CSS px, and its pixelRatio (px / css). */
  css: number;
  pixelRatio: number;
  /** Map fit in CSS px (centre and zoom for MapLibre). */
  fit: SheetFit;
  /** Line widths are given in output px at 1024 px; MapLibre takes CSS px: × css / 1024. */
  lineScale: number;
}

/**
 * Sizes the hidden map so the parish fits at DETAIL_ZOOM or more where it can (a bigger container,
 * a lower pixelRatio: same output size, more tile detail), within MAX_CSS; small parishes use a
 * container of px / 2 (pixelRatio 2), which keeps their tiles few.
 */
export function renderPlan(bounds: Bounds, px: number): RenderPlan {
  const base = fitSheet(bounds, px, px * PAD);
  const css = Math.min(MAX_CSS, Math.max(Math.ceil(px / 2), Math.ceil(px * 2 ** (DETAIL_ZOOM - base.zoom))));
  return { px, css, pixelRatio: px / css, fit: fitSheet(bounds, css, css * PAD), lineScale: css / 1024 };
}

// ---- sheets ------------------------------------------------------------------------

export type SheetId = "base" | "water" | "roads" | "outline";
export const SHEETS: readonly SheetId[] = ["base", "water", "roads", "outline"];
/** Sheets drawn by the hidden map from the vector tiles; the others are drawn from the parish geometry. */
export const TILE_SHEETS: readonly SheetId[] = ["water", "roads"];

export interface StackPalette {
  /** The glass plate every sheet sits on, its edge and its shadow. */
  plate: string;
  plateEdge: string;
  shadow: string;
  /** Base plate: land of a PNCT parish / any other (never PNCT colour for a non-PNCT parish). */
  land: { pnct: string; other: string };
  landEdge: { pnct: string; other: string };
  water: string;
  waterway: string;
  road: { major: string; primary: string; secondary: string; minor: string; path: string };
  rail: string;
  /** The top cap: boundary, name and the name's halo. */
  outline: string;
  label: string;
  halo: string;
}

export const STACK_PALETTES: Record<Theme, StackPalette> = {
  light: {
    plate: "rgba(255, 255, 255, 0.3)",
    plateEdge: "rgba(47, 59, 66, 0.28)",
    shadow: "rgba(15, 30, 40, 0.22)",
    land: { pnct: "#cfe9e5", other: "#e4e8ec" },
    landEdge: { pnct: "#0f8a7e", other: "#64748b" },
    water: "#7fb2e0",
    waterway: "#24578f",
    road: { major: "#b45309", primary: "#1f2937", secondary: "#374151", minor: "#6b7280", path: "#8b939c" },
    rail: "#111827",
    outline: "#0b3d39",
    label: "#0b3d39",
    halo: "#ffffff",
  },
  dark: {
    plate: "rgba(44, 51, 58, 0.38)",
    plateEdge: "rgba(169, 181, 190, 0.32)",
    shadow: "rgba(0, 0, 0, 0.6)",
    land: { pnct: "#123f3a", other: "#2a3036" },
    landEdge: { pnct: "#22b8a7", other: "#94a3b8" },
    water: "#2d5d8a",
    waterway: "#8cbbeb",
    road: { major: "#fbbf24", primary: "#f3f4f6", secondary: "#d1d5db", minor: "#9ca3af", path: "#6b7280" },
    rail: "#f9fafb",
    outline: "#8ae6d8",
    label: "#e6f7f4",
    halo: "#0c0c0c",
  },
};

const SOURCE = "openmaptiles";
const isLine: ExpressionSpecification = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
const cls: ExpressionSpecification = ["get", "class"];
export const ROAD_CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service", "busway", "raceway"];
export const PATH_CLASSES = ["track", "path"];
export const RAIL_CLASSES = ["rail", "transit"];

/**
 * The hidden map's layers for one tile sheet, hidden until its turn (`visible`). Widths in output
 * px at 1024 px, × `lineScale` (RenderPlan). No symbol layers: no glyph or sprite requests.
 */
export function sheetLayers(sheet: SheetId, pal: StackPalette, lineScale: number, visible = false): LayerSpecification[] {
  const w = (px: number) => Math.round(px * lineScale * 100) / 100;
  const visibility = visible ? "visible" : "none";
  const line = { visibility, "line-cap": "round", "line-join": "round" } as const;
  if (sheet === "water") {
    return [
      { id: "ls-water", type: "fill", source: SOURCE, "source-layer": "water", layout: { visibility }, paint: { "fill-color": pal.water } },
      {
        id: "ls-waterway",
        type: "line",
        source: SOURCE,
        "source-layer": "waterway",
        filter: isLine,
        layout: line,
        // Rivers wider than canals, canals than streams, streams than ditches and drains.
        paint: { "line-color": pal.waterway, "line-width": ["match", cls, "river", w(3.4), "canal", w(2.4), "stream", w(1.4), w(1)] },
      },
    ];
  }
  if (sheet === "roads") {
    return [
      {
        id: "ls-path",
        type: "line",
        source: SOURCE,
        "source-layer": "transportation",
        filter: ["all", isLine, ["in", cls, ["literal", PATH_CLASSES]]],
        layout: { visibility, "line-join": "round" },
        paint: { "line-color": pal.road.path, "line-width": w(1.1), "line-dasharray": [2, 1.5] },
      },
      {
        id: "ls-road",
        type: "line",
        source: SOURCE,
        "source-layer": "transportation",
        filter: ["all", isLine, ["in", cls, ["literal", ROAD_CLASSES]]],
        layout: { ...line, "line-sort-key": ["match", cls, ["motorway", "trunk"], 5, "primary", 4, ["secondary", "tertiary"], 3, 1] },
        paint: {
          "line-color": ["match", cls, ["motorway", "trunk"], pal.road.major, "primary", pal.road.primary, ["secondary", "tertiary"], pal.road.secondary, pal.road.minor],
          "line-width": ["match", cls, ["motorway", "trunk"], w(4.4), "primary", w(3.2), ["secondary", "tertiary"], w(2.2), w(1.2)],
        },
      },
      {
        id: "ls-rail",
        type: "line",
        source: SOURCE,
        "source-layer": "transportation",
        filter: ["all", isLine, ["in", cls, ["literal", RAIL_CLASSES]]],
        layout: { visibility, "line-join": "round" },
        paint: { "line-color": pal.rail, "line-width": w(1.8), "line-dasharray": [3, 2] },
      },
    ];
  }
  return [];
}

/** Whether a sheet has anything drawn: any pixel more than faintly opaque (RGBA bytes). */
export function hasInk(rgba: ArrayLike<number>, minAlpha = 8): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > minAlpha) return true;
  return false;
}

// ---- layout ------------------------------------------------------------------------

export type Layout = "stack" | "flat";

/** The layout shown: what the viewer picked, but always flat under reduced motion. */
export const layoutFor = (requested: Layout, reducedMotion: boolean): Layout => (reducedMotion ? "flat" : requested);

/** The stack's tilt and default turn, degrees. */
export const TILT = 55;
export const TURN = -30;
/** The drag-rotate range around Z, degrees. */
export const TURN_RANGE: [number, number] = [-75, 15];
export const clampTurn = (deg: number): number => Math.min(TURN_RANGE[1], Math.max(TURN_RANGE[0], deg));

/** A sheet's height in the stack (CSS px): its place times the gap, plus the lift when raised. */
export const stackZ = (index: number, gap: number, lifted: boolean, lift = gap * 0.6): number => index * gap + (lifted ? lift : 0);

/** The stack's transform: tilted, then turned. */
export const stackTransform = (turn: number, tilt = TILT): string => `rotateX(${tilt}deg) rotateZ(${turn}deg)`;

// ---- the dialog --------------------------------------------------------------------

export interface LayerStackDeps {
  /** The main map's live `openmaptiles` source (same tiles and host as the basemap: no CSP change). */
  source: () => SourceSpecification | undefined;
  parish: (dicofre: string) => Parish | undefined;
  geometry: (dicofre: string) => Area | undefined;
  bounds: (dicofre: string) => Bounds | undefined;
  theme: () => Theme;
  /** Creates the hidden map (main.ts: new maplibregl.Map, so this module needs no MapLibre at runtime). */
  createMap: (options: MapOptions) => MapLibreMap;
  reducedMotion: MediaQueryList;
}

type SheetState = "loading" | "ready" | "empty" | "failed";

interface SheetView {
  id: SheetId;
  button: HTMLButtonElement;
  canvas: HTMLCanvasElement;
  num: HTMLElement;
  name: HTMLElement;
  note: HTMLElement;
  state: SheetState;
}

const IDLE_TIMEOUT = 30_000;
const DRAG_START = 6;
const DRAG_DEG_PER_PX = 0.3;

/** Waits for `event` on `map`, or rejects after `ms` or on a map error before it. */
function waitMap(map: MapLibreMap, event: "load" | "idle", ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(new Error(`layer stack: no ${event} after ${ms} ms`)), ms);
    const onEvent = () => done();
    const onError = (e: object) => {
      if (event === "load") done((e as { error?: Error }).error ?? new Error("layer stack: map error"));
    };
    const done = (err?: Error) => {
      clearTimeout(timer);
      map.off(event, onEvent);
      map.off("error", onError);
      if (err) reject(err);
      else resolve();
    };
    map.once(event, onEvent);
    map.on("error", onError);
  });
}

export class LayerStack {
  private dialog: HTMLDialogElement | null = null;
  private opener: HTMLElement | null = null;
  private dicofre: string | null = null;
  private sheets: SheetView[] = [];
  private token = 0;
  private map: MapLibreMap | null = null;
  private container: HTMLDivElement | null = null;
  private requested: Layout = "stack";
  private turn = TURN;
  private stackEl: HTMLElement | null = null;
  private texts: Record<string, HTMLElement> = {};
  private readonly onMotion = () => this.applyLayout();

  constructor(private readonly deps: LayerStackDeps) {}

  /** The parish on show, or null. */
  current(): string | null {
    return this.dicofre;
  }

  open(dicofre: string, opener: HTMLElement | null): void {
    const p = this.deps.parish(dicofre);
    if (!p || !this.deps.geometry(dicofre) || !this.deps.bounds(dicofre)) return;
    performance.mark("layerstack:open");
    if (this.dialog) this.close(false);
    this.dicofre = dicofre;
    this.opener = opener;
    this.turn = TURN;
    this.build(p);
    this.dialog!.showModal();
    this.deps.reducedMotion.addEventListener("change", this.onMotion);
    void this.render();
  }

  /** Closes the dialog; `restoreFocus` puts focus back on the button that opened it. */
  close(restoreFocus = true): void {
    if (!this.dialog) return;
    this.token++;
    this.disposeMap();
    this.deps.reducedMotion.removeEventListener("change", this.onMotion);
    const dialog = this.dialog;
    this.dialog = null;
    this.dicofre = null;
    this.sheets = [];
    this.stackEl = null;
    if (dialog.open) dialog.close();
    dialog.remove();
    if (restoreFocus) {
      // The panel may have re-rendered since (a language switch): then its current Layers button.
      const target = this.opener?.isConnected ? this.opener : document.querySelector<HTMLElement>('[data-testid="layers-button"]');
      target?.focus();
    }
    this.opener = null;
  }

  /** The theme changed: redraw the sheets in its palette. */
  setTheme(): void {
    if (this.dialog) void this.render();
  }

  /** The language changed: every text in the dialog (place names stay as they are). */
  relabel(): void {
    if (this.dialog) this.applyText();
  }

  // ---- DOM ------------------------------------------------------------------------

  private build(p: Parish): void {
    const title = h("h2", { id: "layerstack-title", "data-testid": "layer-stack-title" }, p.freguesia);
    const kicker = h("p", { class: "kicker" });
    const stackBtn = h("button", { type: "button", class: "ls-toggle", "data-layout": "stack", "data-testid": "layer-stack-stack" });
    const flatBtn = h("button", { type: "button", class: "ls-toggle", "data-layout": "flat", "data-testid": "layer-stack-flat" });
    const toggles = h("div", { class: "ls-toggles", role: "group" }, stackBtn, flatBtn);
    for (const b of [stackBtn, flatBtn]) {
      b.addEventListener("click", () => {
        this.requested = b.dataset.layout as Layout;
        this.applyLayout();
      });
    }
    const back = h("button", { type: "button", class: "ls-back", "data-testid": "layer-stack-back" });
    back.addEventListener("click", () => this.close());

    const stack = h("div", { class: "ls-stack", role: "group" });
    this.sheets = SHEETS.map((id, i) => {
      const canvas = h("canvas", { class: "ls-canvas", "aria-hidden": "true" });
      const num = h("span", { class: "ls-num" }, String(i + 1).padStart(2, "0"));
      const name = h("span", { class: "ls-name" });
      const note = h("span", { class: "ls-note" });
      const chip = h("span", { class: "ls-chip", "data-testid": "layer-stack-chip", "aria-hidden": "true" }, num, name, note);
      const button = h("button", { type: "button", class: "ls-sheet", "aria-pressed": "false", "data-sheet": id, "data-state": "loading", "data-testid": "layer-stack-sheet" }, canvas, chip);
      button.style.setProperty("--i", String(i));
      button.addEventListener("click", () => {
        const on = button.getAttribute("aria-pressed") !== "true";
        for (const s of this.sheets) s.button.setAttribute("aria-pressed", String(on && s.button === button));
      });
      stack.append(button);
      return { id, button, canvas, num, name, note, state: "loading" as SheetState };
    });
    this.stackEl = stack;
    const scene = h("div", { class: "ls-scene", "data-testid": "layer-stack-scene" }, stack);
    this.attachDrag(scene);

    const hint = h("p", { class: "ls-hint" });
    const detail = h("p", { class: "ls-detail" });
    const credit = h("p", { class: "ls-credit", "data-testid": "layer-stack-credit" });
    const dialog = h(
      "dialog",
      { class: "layerstack", "aria-labelledby": "layerstack-title", "data-testid": "layer-stack" },
      h("header", { class: "ls-header" }, h("div", { class: "ls-heading" }, kicker, title), h("div", { class: "ls-controls" }, toggles, back)),
      scene,
      h("footer", { class: "ls-footer" }, hint, detail, credit),
    );
    // Esc: the dialog's own cancel; close through close() so focus and the hidden map are handled.
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.close();
    });
    document.body.append(dialog);
    this.dialog = dialog;
    this.texts = { kicker, stackBtn, flatBtn, toggles, back, stack, hint, detail, credit };
    this.applyText();
    this.applyLayout();
  }

  private applyText(): void {
    const x = this.texts;
    x.kicker.textContent = tl.kicker;
    x.stackBtn.textContent = tl.stack;
    x.flatBtn.textContent = tl.flat;
    x.toggles.setAttribute("aria-label", tl.layout);
    x.back.textContent = tl.back;
    x.stack.setAttribute("aria-label", tl.sheets);
    x.hint.textContent = tl.hint;
    x.detail.textContent = tl.detail;
    x.credit.replaceChildren(...basemapCredits());
    this.sheets.forEach((s) => this.labelSheet(s));
  }

  private labelSheet(s: SheetView): void {
    const i = SHEETS.indexOf(s.id);
    const note = s.state === "loading" ? tl.loading : s.state === "empty" ? tl.empty : s.state === "failed" ? tl.failed : "";
    s.name.textContent = tl.sheet[s.id];
    s.note.textContent = note;
    s.note.hidden = !note;
    s.button.setAttribute("aria-label", tl.sheetLabel(i + 1, SHEETS.length, tl.sheet[s.id], note));
  }

  private setState(s: SheetView, state: SheetState): void {
    s.state = state;
    s.button.dataset.state = state;
    this.labelSheet(s);
  }

  private applyLayout(): void {
    if (!this.dialog || !this.stackEl) return;
    const reduced = this.deps.reducedMotion.matches;
    const layout = layoutFor(this.requested, reduced);
    this.dialog.dataset.layout = layout;
    this.dialog.dataset.reducedMotion = String(reduced);
    this.texts.toggles.hidden = reduced;
    this.texts.hint.hidden = layout !== "stack";
    for (const b of [this.texts.stackBtn, this.texts.flatBtn]) b.setAttribute("aria-pressed", String(b.dataset.layout === layout));
    this.stackEl.style.setProperty("--rz", `${this.turn}deg`);
    this.stackEl.style.setProperty("--rx", `${TILT}deg`);
  }

  /** Sideways drag turns the stack (stack layout, no reduced motion); a drag swallows the click after it. */
  private attachDrag(scene: HTMLElement): void {
    let start: { x: number; turn: number; id: number } | null = null;
    let dragging = false;
    scene.addEventListener("pointerdown", (e) => {
      if (this.dialog?.dataset.layout !== "stack" || e.button !== 0) return;
      start = { x: e.clientX, turn: this.turn, id: e.pointerId };
      dragging = false;
    });
    scene.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      if (!dragging && Math.abs(dx) < DRAG_START) return;
      if (!dragging) {
        dragging = true;
        scene.setPointerCapture(e.pointerId);
        scene.classList.add("ls-dragging");
      }
      this.turn = clampTurn(start.turn + dx * DRAG_DEG_PER_PX);
      this.stackEl?.style.setProperty("--rz", `${this.turn}deg`);
    });
    const end = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      start = null;
      scene.classList.remove("ls-dragging");
      if (dragging) {
        const swallow = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        scene.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => scene.removeEventListener("click", swallow, { capture: true }), 0);
      }
      dragging = false;
    };
    scene.addEventListener("pointerup", end);
    scene.addEventListener("pointercancel", end);
  }

  // ---- rendering ------------------------------------------------------------------

  private disposeMap(): void {
    this.map?.remove();
    this.map = null;
    this.container?.remove();
    this.container = null;
  }

  private async render(): Promise<void> {
    const token = ++this.token;
    this.disposeMap();
    const dicofre = this.dicofre!;
    const p = this.deps.parish(dicofre)!;
    const area = this.deps.geometry(dicofre)!;
    const bounds = this.deps.bounds(dicofre)!;
    const pal = STACK_PALETTES[this.deps.theme()];
    const px = targetPx(window.devicePixelRatio);
    const plan = renderPlan(bounds, px);
    const rings = projectArea(area, fitSheet(bounds, px, px * PAD));
    delete this.dialog!.dataset.stackReady;
    for (const s of this.sheets) {
      s.canvas.width = px;
      s.canvas.height = px;
      s.canvas.getContext("2d")!.clearRect(0, 0, px, px);
      this.setState(s, "loading");
    }
    const view = (id: SheetId) => this.sheets.find((s) => s.id === id)!;
    this.drawBase(view("base"), rings, pal, p);
    this.drawOutline(view("outline"), rings, pal, p);
    await this.drawTiles(token, plan, rings, pal, TILE_SHEETS.map(view));
    if (token !== this.token || !this.dialog) return;
    this.dialog.dataset.stackReady = "true";
    performance.mark("layerstack:ready");
    try {
      performance.measure("layerstack", "layerstack:open", "layerstack:ready");
    } catch {
      // A re-render after a theme switch has no fresh open mark to measure from.
    }
  }

  /** The glass plate under a sheet's content: the parish shape, faint, with a soft shadow. */
  private plate(ctx: CanvasRenderingContext2D, rings: Ring[], pal: StackPalette, px: number): void {
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.shadowColor = pal.shadow;
    ctx.shadowBlur = px * 0.02;
    ctx.shadowOffsetY = px * 0.006;
    traceArea(ctx, rings);
    ctx.fillStyle = pal.plate;
    ctx.fill("evenodd");
    ctx.restore();
    ctx.save();
    traceArea(ctx, rings);
    ctx.strokeStyle = pal.plateEdge;
    ctx.lineWidth = px / 900;
    ctx.stroke();
    ctx.restore();
  }

  private drawBase(s: SheetView, rings: Ring[], pal: StackPalette, p: Parish): void {
    const ctx = s.canvas.getContext("2d")!;
    const px = s.canvas.width;
    const kind = p.pnct ? "pnct" : "other"; // a disputed parish is never pnct (data.ts)
    ctx.save();
    ctx.shadowColor = pal.shadow;
    ctx.shadowBlur = px * 0.025;
    ctx.shadowOffsetY = px * 0.01;
    traceArea(ctx, rings);
    ctx.fillStyle = pal.land[kind];
    ctx.fill("evenodd");
    ctx.restore();
    traceArea(ctx, rings);
    ctx.strokeStyle = pal.landEdge[kind];
    ctx.lineWidth = px / 400;
    ctx.lineJoin = "round";
    ctx.stroke();
    this.setState(s, "ready");
  }

  private drawOutline(s: SheetView, rings: Ring[], pal: StackPalette, p: Parish): void {
    const ctx = s.canvas.getContext("2d")!;
    const px = s.canvas.width;
    traceArea(ctx, rings);
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = px / 220;
    ctx.lineJoin = "round";
    ctx.stroke();
    this.plate(ctx, rings, pal, px);
    // The name (a place name: never translated), wrapped and shrunk to fit.
    const [x, y] = labelPoint(rings);
    let size = Math.round(px * 0.042);
    let lines: string[] = [];
    for (; size > px * 0.018; size = Math.round(size * 0.88)) {
      ctx.font = `600 ${size}px system-ui, sans-serif`;
      lines = wrap(ctx, p.freguesia, px * 0.62);
      if (lines.length <= 3) break;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const lh = size * 1.2;
    lines.forEach((line, i) => {
      const ly = y + (i - (lines.length - 1) / 2) * lh;
      ctx.lineWidth = size * 0.28;
      ctx.strokeStyle = pal.halo;
      ctx.strokeText(line, x, ly);
      ctx.fillStyle = pal.label;
      ctx.fillText(line, x, ly);
    });
    this.setState(s, "ready");
  }

  /** Water and roads from the vector tiles, one after the other on one hidden map, removed after. */
  private async drawTiles(token: number, plan: RenderPlan, rings: Ring[], pal: StackPalette, views: SheetView[]): Promise<void> {
    const live = () => token === this.token;
    const fail = (from = 0) => views.slice(from).forEach((s) => s.state === "loading" && this.setState(s, "failed"));
    const source = this.deps.source();
    if (!source) return fail();
    const container = h("div", { class: "ls-offscreen", "aria-hidden": "true" });
    container.style.width = container.style.height = `${plan.css}px`;
    document.body.append(container);
    this.container = container;
    let map: MapLibreMap;
    try {
      map = this.deps.createMap({
        container,
        style: { version: 8, sources: { openmaptiles: source }, layers: views.flatMap((s) => sheetLayers(s.id, pal, plan.lineScale)) },
        center: plan.fit.center,
        zoom: plan.fit.zoom,
        minZoom: 0,
        maxZoom: 22,
        pixelRatio: plan.pixelRatio,
        interactive: false,
        attributionControl: false,
        fadeDuration: 0,
        renderWorldCopies: false,
        canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
      });
    } catch (err) {
      console.error(err); // no WebGL
      this.disposeMap();
      return fail();
    }
    this.map = map;
    try {
      await waitMap(map, "load", IDLE_TIMEOUT);
      for (const [i, s] of views.entries()) {
        if (!live()) return;
        for (const other of views) for (const layer of sheetLayers(other.id, pal, 1)) map.setLayoutProperty(layer.id, "visibility", other === s ? "visible" : "none");
        const idle = waitMap(map, "idle", IDLE_TIMEOUT);
        map.triggerRepaint();
        try {
          await idle;
        } catch (err) {
          if (!live()) return;
          console.error(err);
          this.setState(s, "failed");
          fail(i + 1);
          return;
        }
        if (!live()) return;
        this.copySheet(s, map.getCanvas(), rings, pal);
      }
    } catch (err) {
      if (!live()) return;
      console.error(err);
      fail();
    } finally {
      if (live()) this.disposeMap();
    }
  }

  /** The hidden map's frame, clipped to the parish, checked for ink, on its glass plate. */
  private copySheet(s: SheetView, from: HTMLCanvasElement, rings: Ring[], pal: StackPalette): void {
    const ctx = s.canvas.getContext("2d")!;
    const px = s.canvas.width;
    ctx.clearRect(0, 0, px, px);
    ctx.drawImage(from, 0, 0, px, px);
    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    traceArea(ctx, rings);
    ctx.fill("evenodd");
    ctx.restore();
    const ink = hasInk(ctx.getImageData(0, 0, px, px).data);
    this.plate(ctx, rings, pal, px);
    this.setState(s, ink ? "ready" : "empty");
  }
}

/** Greedy word wrap of `text` into lines no wider than `max` px. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
