import { describe, expect, it } from "vitest";
import { checkUrl, clampGoogleZoom, GMAPS_CHECK_ZOOM, gmapsUrl, googleZoom, viewUrl, visibleCenter } from "./gmaps";

// Fixtures are worked out by hand (comments): at MapLibre zoom 10 the world is 512 · 2^10 = 524288 px,
// so near the equator 1 px is 360 / 524288 = 0.000686645…° of longitude (and, to < 1e-6°, of latitude).
const Z10_DEG_PER_PX = 360 / 524288;
const NO_PAD = { top: 0, right: 0, bottom: 0, left: 0 };
const FLAT = { pitch: 0, bearing: 0, fov: 36.87 };
// tan(fov / 2) = 0.5, so on a 600 px map the eye is d = 300 / 0.5 = 600 px from the centre.
const FOV = (2 * Math.atan(0.5) * 180) / Math.PI;

describe("gmapsUrl", () => {
  it("builds the documented Maps URL with api=1, satellite and nothing else", () => {
    expect(gmapsUrl(39.926812345, -8.151879999, 17)).toBe("https://www.google.com/maps/@?api=1&map_action=map&center=39.926812,-8.15188&zoom=17&basemap=satellite");
    const url = new URL(gmapsUrl(40, -8, 12));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/@");
    expect([...url.searchParams.keys()]).toEqual(["api", "map_action", "center", "zoom", "basemap"]);
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.hash).toBe("");
  });

  it("rounds coordinates to 6 decimals without trailing zeros or -0", () => {
    expect(gmapsUrl(40.1234565, -7.0000004, 10)).toContain("center=40.123457,-7&");
    expect(gmapsUrl(-0.0000004, 0.0000004, 10)).toContain("center=0,0&");
    expect(gmapsUrl(38.5, -9.25, 10)).toContain("center=38.5,-9.25&");
  });

  it("clamps the zoom to a whole number in 0–21", () => {
    expect(clampGoogleZoom(25)).toBe(21);
    expect(clampGoogleZoom(-3)).toBe(0);
    expect(clampGoogleZoom(16.4)).toBe(16);
    expect(clampGoogleZoom(16.5)).toBe(17);
    expect(gmapsUrl(40, -8, 30)).toContain("&zoom=21&");
    expect(gmapsUrl(40, -8, -1)).toContain("&zoom=0&");
  });
});

describe("googleZoom (MapLibre 512 px tiles → Google 256 px tiles: + 1)", () => {
  it("adds one and rounds", () => {
    expect(googleZoom(10)).toBe(11);
    expect(googleZoom(9.6)).toBe(11); // 10.6
    expect(googleZoom(9.4)).toBe(10); // 10.4
    expect(googleZoom(5.2)).toBe(6);
  });
  it("stays inside 0–21", () => {
    expect(googleZoom(20.7)).toBe(21);
    expect(googleZoom(-2)).toBe(0);
  });
});

describe("checkUrl", () => {
  it("centres on the checked point at Google zoom 17", () => {
    expect(GMAPS_CHECK_ZOOM).toBe(17);
    expect(checkUrl(40.08621, -7.11504)).toBe("https://www.google.com/maps/@?api=1&map_action=map&center=40.08621,-7.11504&zoom=17&basemap=satellite");
  });
});

describe("visibleCenter", () => {
  const size = { width: 1440, height: 900 };

  it("is the map centre with no padding and a flat camera", () => {
    const c = visibleCenter([-8, 40], 10, size, NO_PAD, FLAT);
    expect(c.lng).toBeCloseTo(-8, 9);
    expect(c.lat).toBeCloseTo(40, 9);
    expect(c.zoom).toBe(10);
  });

  it("moves left by half the side panel (desktop, 400 px panel)", () => {
    // The visible area is 1040 px wide, its centre 200 px left of the container centre:
    // 200 · 360 / 524288 = 0.1373291015625° west.
    const c = visibleCenter([0, 0], 10, size, { top: 0, right: 400, bottom: 0, left: 0 }, FLAT);
    expect(c.lng).toBeCloseTo(-0.1373291015625, 9);
    expect(c.lat).toBeCloseTo(0, 9);
    expect(c.zoom).toBe(10);
  });

  it("moves up when the phone sheet covers the bottom (toolbar 120 px, sheet 333.5 px)", () => {
    // Centre offset (120 − 333.5) / 2 = −106.75 px (north): 106.75 · 360 / 524288 = 0.0732994…°.
    const c = visibleCenter([0, 0], 10, { width: 375, height: 667 }, { top: 120, right: 0, bottom: 333.5, left: 0 }, FLAT);
    expect(c.lng).toBeCloseTo(0, 9);
    expect(c.lat).toBeCloseTo(106.75 * Z10_DEG_PER_PX, 6);
  });

  it("with a 45° pitch, finds the farther ground and its smaller scale", () => {
    // 600 px map, d = 600. Visible centre 150 px above the centre: the ray is atan(150 / 600) above the
    // centre ray; the eye is 600 · cos 45° = 300√2 high, so the ground is reached at
    // 300√2 − 300√2 · tan(45° + atan 0.25) = 300√2 · (1 − 5/3) = −200√2 px (north), at depth
    // 600 + 200√2 · sin 45° = 800: drawn 600 / 800 as large, a zoom of 10 + log2(0.75).
    const c = visibleCenter([0, 0], 10, { width: 800, height: 600 }, { top: 0, right: 0, bottom: 300, left: 0 }, { pitch: 45, bearing: 0, fov: FOV });
    expect(c.lng).toBeCloseTo(0, 9);
    expect(c.lat).toBeCloseTo(200 * Math.SQRT2 * Z10_DEG_PER_PX, 5); // 0.194212…°
    expect(c.zoom).toBeCloseTo(10 + Math.log2(0.75), 9);
  });

  it("turns the offset with the bearing (90°: screen up is east)", () => {
    const c = visibleCenter([0, 0], 10, { width: 800, height: 600 }, { top: 0, right: 0, bottom: 300, left: 0 }, { pitch: 45, bearing: 90, fov: FOV });
    expect(c.lng).toBeCloseTo(200 * Math.SQRT2 * Z10_DEG_PER_PX, 9);
    expect(c.lat).toBeCloseTo(0, 9);
    expect(c.zoom).toBeCloseTo(10 + Math.log2(0.75), 9);
  });

  it("does not change the zoom for a pitched camera with the visible centre on the map centre", () => {
    const pad = { top: 60, right: 0, bottom: 60, left: 0 };
    const c = visibleCenter([-8, 40], 12, { width: 800, height: 600 }, pad, { pitch: 50, bearing: 20, fov: FOV });
    expect(c.lng).toBeCloseTo(-8, 9);
    expect(c.lat).toBeCloseTo(40, 9);
    expect(c.zoom).toBeCloseTo(12, 9);
  });
});

describe("viewUrl", () => {
  it("is the URL of the visible centre at Google zoom = MapLibre zoom + 1", () => {
    expect(viewUrl([0, 0], 10, { width: 1440, height: 900 }, { top: 0, right: 400, bottom: 0, left: 0 }, FLAT)).toBe(
      "https://www.google.com/maps/@?api=1&map_action=map&center=0,-0.137329&zoom=11&basemap=satellite",
    );
    // 45° pitch fixture above: 10 + log2(0.75) = 9.585 → 10.585 → 11.
    expect(viewUrl([0, 0], 10, { width: 800, height: 600 }, { top: 0, right: 0, bottom: 300, left: 0 }, { pitch: 45, bearing: 0, fov: FOV })).toContain("&zoom=11&");
  });
});
