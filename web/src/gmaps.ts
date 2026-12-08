/**
 * "Open in Google Maps" links: Google's documented Maps URL (Maps URLs, `map_action=map`) with the
 * satellite basemap, so viewers see the aerial "real surface" without the app licensing imagery.
 *
 *   https://www.google.com/maps/@?api=1&map_action=map&center=<lat>,<lng>&zoom=<z>&basemap=satellite
 *
 * - `api=1` is required: without it Google ignores every other parameter.
 * - Nothing but coordinates and a zoom goes in the URL (no selection, no hash, no language).
 * - The documented URL has no bearing or tilt, so Google opens flat and north-up (the link's
 *   tooltip says so).
 * - Zoom: MapLibre's world is 512 px tiles × 2^z, Google's 256 px × 2^z, so the same ground scale is
 *   Google zoom = MapLibre zoom + 1 (GMAPS_ZOOM_OFFSET; checked against Google, see
 *   docs/reports/google-maps-link.md). Google takes whole zooms 0–21.
 */
import { eyeDistance, groundOffset, latOf, lngOf, mercX, mercY, type Padding, type Size, TILE_SIZE } from "./camera";

export const GMAPS_BASE = "https://www.google.com/maps/@";
/** Google zoom − MapLibre zoom at the same ground scale (512 px vs 256 px tiles). */
export const GMAPS_ZOOM_OFFSET = 1;
/** Google zoom for a land check link: a few streets around the checked point. */
export const GMAPS_CHECK_ZOOM = 17;
const MAX_ZOOM = 21;

/** 6 decimals (~0.1 m), without trailing zeros or "-0". */
const coord = (v: number): string => String(Number(v.toFixed(6)) + 0);

/** A Google zoom: a whole number in 0–21. */
export const clampGoogleZoom = (z: number): number => Math.min(MAX_ZOOM, Math.max(0, Math.round(z)));

/** The Google zoom that shows the ground at the scale of MapLibre zoom `z`. */
export const googleZoom = (maplibreZoom: number): number => clampGoogleZoom(maplibreZoom + GMAPS_ZOOM_OFFSET);

/** The Maps URL for a point and a Google zoom (clamped and rounded here). */
export function gmapsUrl(lat: number, lng: number, zoom: number): string {
  // Only digits, ".", "-" and "," go in: nothing to escape.
  return `${GMAPS_BASE}?api=1&map_action=map&center=${coord(lat)},${coord(lng)}&zoom=${clampGoogleZoom(zoom)}&basemap=satellite`;
}

/**
 * What the viewer actually sees: the ground point at the centre of the visible area (the map minus
 * `pad`: the toolbar, the side panel or the phone sheet) and the MapLibre zoom of the ground there.
 *
 * The map centre (map.getCenter()) is the middle of the whole container, which the panel or sheet
 * partly covers. With a pitch, a screen point above the centre is farther from the camera, so both
 * where it lands (groundOffset) and its scale change: the ground there is drawn d / depth times as
 * large as at the centre (d: the eye's distance to the centre; depth: to that ground point, along the
 * view direction), which is a zoom change of log2(d / depth).
 */
export function visibleCenter(
  center: [number, number],
  zoom: number,
  size: Size,
  pad: Padding,
  view: { pitch: number; bearing: number; fov: number },
): { lng: number; lat: number; zoom: number } {
  // The visible area's centre relative to the container centre (px, x right, y down).
  const tc = { x: (pad.left - pad.right) / 2, y: (pad.top - pad.bottom) / 2 };
  const cam = { ...view, height: size.height };
  const g = groundOffset(tc, cam);
  const world = TILE_SIZE * 2 ** zoom;
  let z = zoom;
  if (view.pitch) {
    const v = groundOffset(tc, { ...cam, bearing: 0 }).y; // towards the camera, before the turn
    const d = eyeDistance(cam);
    z += Math.log2(d / (d - v * Math.sin((view.pitch * Math.PI) / 180)));
  }
  return { lng: lngOf(mercX(center[0]) + g.x / world), lat: latOf(mercY(center[1]) + g.y / world), zoom: z };
}

/** The Maps URL for the visible area of the current view (visibleCenter). */
export function viewUrl(...args: Parameters<typeof visibleCenter>): string {
  const c = visibleCenter(...args);
  return gmapsUrl(c.lat, c.lng, googleZoom(c.zoom));
}

/** The Maps URL for a land check point, at GMAPS_CHECK_ZOOM. */
export const checkUrl = (lat: number, lng: number): string => gmapsUrl(lat, lng, GMAPS_CHECK_ZOOM);
