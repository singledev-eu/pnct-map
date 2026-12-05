import { describe, expect, it } from "vitest";
import type { MultiPolygon } from "geojson";
import {
  clampTurn,
  DETAIL_ZOOM,
  fitSheet,
  hasInk,
  insideRings,
  labelPoint,
  layoutFor,
  MAX_CSS,
  PAD,
  projectArea,
  projectPoint,
  renderPlan,
  sheetLayers,
  SHEETS,
  STACK_PALETTES,
  stackTransform,
  stackZ,
  targetPx,
  TILE_SHEETS,
  traceArea,
  TURN_RANGE,
} from "./layerstack";

// A square parish with a square hole, plus a separate island: a MultiPolygon with a hole.
const AREA: MultiPolygon = {
  type: "MultiPolygon",
  coordinates: [
    [
      [[-8, 40], [-7.9, 40], [-7.9, 40.1], [-8, 40.1], [-8, 40]],
      [[-7.97, 40.03], [-7.93, 40.03], [-7.93, 40.07], [-7.97, 40.07], [-7.97, 40.03]],
    ],
    [[[-7.88, 40.02], [-7.86, 40.02], [-7.86, 40.04], [-7.88, 40.04], [-7.88, 40.02]]],
  ],
};
const BOUNDS: [number, number, number, number] = [-8, 40, -7.86, 40.1];

describe("fitSheet / projectPoint", () => {
  it("fits the bounds inside the padded square, centred", () => {
    const fit = fitSheet(BOUNDS, 1000, 100);
    const [x0, y0] = projectPoint(fit, BOUNDS[0], BOUNDS[3]);
    const [x1, y1] = projectPoint(fit, BOUNDS[2], BOUNDS[1]);
    // The wider side spans exactly the padded width; the other is centred.
    expect(Math.max(x1 - x0, y1 - y0)).toBeCloseTo(800, 6);
    expect((x0 + x1) / 2).toBeCloseTo(500, 6);
    expect((y0 + y1) / 2).toBeCloseTo(500, 6);
    expect(y0).toBeLessThan(y1); // north up
    // The centre projects to the middle, and the zoom matches MapLibre's 512 px world.
    expect(projectPoint(fit, ...fit.center)).toEqual([expect.closeTo(500, 6), expect.closeTo(500, 6)]);
    expect(512 * 2 ** fit.zoom).toBeCloseTo(fit.scale, 6);
  });

  it("scales linearly with the canvas: the CSS fit times pixelRatio is the output fit", () => {
    const out = fitSheet(BOUNDS, 1536, 1536 * PAD);
    const css = fitSheet(BOUNDS, 768, 768 * PAD);
    const [a, b] = [projectPoint(out, -7.95, 40.05), projectPoint(css, -7.95, 40.05)];
    expect(a[0]).toBeCloseTo(b[0] * 2, 6);
    expect(a[1]).toBeCloseTo(b[1] * 2, 6);
    expect(out.center).toEqual(css.center);
  });
});

describe("projectArea / traceArea", () => {
  it("keeps every ring, holes included, of every polygon", () => {
    const rings = projectArea(AREA, fitSheet(BOUNDS, 1000, 80));
    expect(rings).toHaveLength(3);
    expect(rings.map((r) => r.length)).toEqual([5, 5, 5]);
  });

  it("traces one path with a closed subpath per ring (even-odd leaves the hole empty)", () => {
    const rings = projectArea(AREA, fitSheet(BOUNDS, 1000, 80));
    const calls: string[] = [];
    traceArea({ beginPath: () => calls.push("begin"), moveTo: () => calls.push("move"), lineTo: () => calls.push("line"), closePath: () => calls.push("close") }, rings);
    expect(calls.filter((c) => c === "begin")).toHaveLength(1);
    expect(calls.filter((c) => c === "move")).toHaveLength(3);
    expect(calls.filter((c) => c === "close")).toHaveLength(3);
    expect(calls.filter((c) => c === "line")).toHaveLength(12);
    // The even-odd rule: the hole's centre is outside, the solid part and the island inside.
    const fit = fitSheet(BOUNDS, 1000, 80);
    expect(insideRings(rings, projectPoint(fit, -7.95, 40.05))).toBe(false);
    expect(insideRings(rings, projectPoint(fit, -7.99, 40.01))).toBe(true);
    expect(insideRings(rings, projectPoint(fit, -7.87, 40.03))).toBe(true);
  });

  it("puts the label inside the area, out of the hole", () => {
    const fit = fitSheet(BOUNDS, 1000, 80);
    const rings = projectArea(AREA, fit);
    // The centroid of the big square is in its hole: the label moves to the nearest inside point.
    expect(insideRings(rings, labelPoint(rings))).toBe(true);
  });
});

describe("renderPlan", () => {
  it("zooms a big parish's hidden map in to the detail zoom, within the largest container", () => {
    // ~30 km across (Alentejo-sized).
    const plan = renderPlan([-8.3, 38.0, -7.95, 38.27], 1024);
    expect(plan.css).toBeGreaterThan(1024);
    expect(plan.css).toBeLessThanOrEqual(MAX_CSS);
    expect(plan.pixelRatio * plan.css).toBeCloseTo(1024, 6);
    expect(plan.lineScale).toBeCloseTo(plan.css / 1024, 6);
    expect(plan.fit.zoom).toBeGreaterThan(fitSheetZoom([-8.3, 38.0, -7.95, 38.27], 1024));
  });

  it("reaches the detail zoom when the container allows it", () => {
    const plan = renderPlan([-8, 40, -7.9, 40.08], 1024); // ~8.5 km
    expect(plan.fit.zoom).toBeGreaterThanOrEqual(DETAIL_ZOOM - 1e-9);
  });

  it("keeps a small parish's container at px / 2 (pixelRatio 2)", () => {
    const plan = renderPlan([-9.15, 38.71, -9.14, 38.72], 1536); // ~1 km, Lisbon
    expect(plan.css).toBe(768);
    expect(plan.pixelRatio).toBe(2);
  });

  it("targets 1024 px per unit of device pixel ratio, at most 1536", () => {
    expect([targetPx(1), targetPx(1.5), targetPx(2), targetPx(3), targetPx(0)]).toEqual([1024, 1536, 1536, 1536, 1024]);
  });
});

const fitSheetZoom = (b: [number, number, number, number], px: number) => fitSheet(b, px, px * PAD).zoom;

describe("sheetLayers", () => {
  const pal = STACK_PALETTES.light;

  it("draws water and roads from the vector tiles, base and outline from the geometry", () => {
    expect(SHEETS).toEqual(["base", "water", "roads", "outline"]);
    expect(TILE_SHEETS).toEqual(["water", "roads"]);
    expect(sheetLayers("base", pal, 1)).toEqual([]);
    expect(sheetLayers("outline", pal, 1)).toEqual([]);
  });

  it("uses only the openmaptiles source, no symbol layers, hidden unless asked", () => {
    for (const id of TILE_SHEETS) {
      const layers = sheetLayers(id, pal, 1);
      expect(layers.length).toBeGreaterThan(0);
      for (const l of layers) {
        expect(l.type).not.toBe("symbol");
        expect("source" in l && l.source).toBe("openmaptiles");
        expect(l.layout?.visibility).toBe("none");
      }
      expect(sheetLayers(id, pal, 1, true).every((l) => l.layout?.visibility === "visible")).toBe(true);
    }
  });

  it("water: the water fill and the waterway lines, rivers widest", () => {
    const [fill, line] = sheetLayers("water", pal, 1);
    expect(fill).toMatchObject({ type: "fill", "source-layer": "water" });
    expect(line).toMatchObject({ type: "line", "source-layer": "waterway" });
    const width = (line.paint as Record<string, unknown[]>)["line-width"];
    const at = (c: string) => width[width.indexOf(c) + 1] as number;
    expect(at("river")).toBeGreaterThan(at("canal"));
    expect(at("canal")).toBeGreaterThan(at("stream"));
    expect(at("stream")).toBeGreaterThan(width.at(-1) as number);
  });

  it("roads: paths dashed, roads by class, rail dashed; filters on transportation classes", () => {
    const layers = sheetLayers("roads", pal, 1);
    expect(layers.map((l) => l.id)).toEqual(["ls-path", "ls-road", "ls-rail"]);
    for (const l of layers) expect(l).toMatchObject({ "source-layer": "transportation" });
    const classes = (id: string) => JSON.stringify((layers.find((l) => l.id === id) as { filter: unknown }).filter);
    expect(classes("ls-path")).toContain('"track","path"');
    expect(classes("ls-rail")).toContain('"rail","transit"');
    expect(classes("ls-road")).toContain('"motorway"');
    expect(classes("ls-road")).not.toContain('"rail"');
    expect((layers[0].paint as Record<string, unknown>)["line-dasharray"]).toBeDefined();
    expect((layers[2].paint as Record<string, unknown>)["line-dasharray"]).toBeDefined();
    const width = (layers[1].paint as Record<string, unknown[]>)["line-width"];
    const motorway = width[3] as number;
    const primary = width[5] as number;
    expect(motorway).toBeGreaterThan(primary);
    expect(primary).toBeGreaterThan(width.at(-1) as number);
  });

  it("scales line widths by the render plan's lineScale", () => {
    const w = (k: number) => (sheetLayers("roads", pal, k)[2].paint as Record<string, number>)["line-width"];
    expect(w(2)).toBeCloseTo(w(1) * 2, 2);
  });

  it("has a palette per theme with the same keys", () => {
    expect(Object.keys(STACK_PALETTES.dark).sort()).toEqual(Object.keys(STACK_PALETTES.light).sort());
  });
});

describe("hasInk", () => {
  it("is false for a transparent canvas and true for one opaque pixel", () => {
    const rgba = new Uint8ClampedArray(4 * 100);
    expect(hasInk(rgba)).toBe(false);
    rgba[4 * 57 + 3] = 4; // a faint antialiasing speck doesn't count
    expect(hasInk(rgba)).toBe(false);
    rgba[4 * 58 + 3] = 200;
    expect(hasInk(rgba)).toBe(true);
  });
});

describe("layout", () => {
  it("is always flat under reduced motion", () => {
    expect(layoutFor("stack", false)).toBe("stack");
    expect(layoutFor("flat", false)).toBe("flat");
    expect(layoutFor("stack", true)).toBe("flat");
    expect(layoutFor("flat", true)).toBe("flat");
  });

  it("stacks sheets one gap apart and lifts a raised one less than a gap", () => {
    expect([0, 1, 2, 3].map((i) => stackZ(i, 100, false))).toEqual([0, 100, 200, 300]);
    expect(stackZ(1, 100, true)).toBe(160);
    expect(stackZ(1, 100, true)).toBeLessThan(stackZ(2, 100, false));
  });

  it("clamps the drag turn and builds the transform", () => {
    expect(clampTurn(-200)).toBe(TURN_RANGE[0]);
    expect(clampTurn(90)).toBe(TURN_RANGE[1]);
    expect(clampTurn(-30)).toBe(-30);
    expect(stackTransform(-30)).toBe("rotateX(55deg) rotateZ(-30deg)");
  });
});
