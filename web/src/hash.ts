/**
 * App state in the URL hash, next to MapLibre's own "map=" parameter:
 *   #map=9.2/41.79/-8.58&f=160763   selected parish (dicofre)
 *   #map=...&c=0808                 selected concelho (code)
 *   #...&d=Faro                     district filter
 *   #...&focus=1                    focus mode, "Only PNCT" (older links used pnct=1)
 *   #...&pa=rnap,natura             protected-areas overlays switched on (category ids)
 *   #...&op=arrendar&t=casas&land=urbano   property-search selector (see prefs.ts)
 *   #list=160763,0808               a shared shortlist (shortlist.ts), shown apart from the viewer's own
 *   #chk=39.92681,-8.15187          a land check at lat,lon (landcheck.ts); /check?lat=..&lon=.. links land here
 *   #...&hz=1                       the wildfire hazard overlay switched on
 *   #...&sv=1                       the nearby-services overlay switched on
 */
import { CONCELHO_CODE, PARISH_CODE } from "./data";
export const MAP_HASH_KEY = "map";

export interface HashState {
  parish: string | null;
  concelho: string | null;
  district: string | null;
  focus: boolean;
  /** Overlay category ids from `pa=`, unvalidated (main.ts keeps the known ones). */
  overlays: string[];
  hasMapView: boolean;
  /** The bearing in `map=` (zoom/lat/lng/bearing/pitch), 0 without one. */
  bearing: number;
  /** A shared shortlist from `list=`, raw (shortlist.ts parseCodes validates it), or null. */
  list: string | null;
  /** A land check point from `chk=`, raw (landcheck.ts parsePoint validates it), or null. */
  check: string | null;
  /** The wildfire hazard overlay (`hz=1`). */
  hazard: boolean;
  /** The nearby-services overlay (`sv=1`). */
  services: boolean;
}

type HashKey = "f" | "c" | "d" | "focus" | "pnct" | "pa" | "op" | "t" | "land" | "list" | "chk" | "hz" | "sv";

const params = (hash: string): URLSearchParams => new URLSearchParams(hash.replace(/^#/, ""));

/** The state in a hash ("#f=…&c=…"); the current page's by default. */
export function readHash(hash: string = window.location.hash): HashState {
  const p = params(hash);
  const f = p.get("f");
  const c = p.get("c");
  return {
    parish: f && PARISH_CODE.test(f) ? f : null,
    concelho: c && CONCELHO_CODE.test(c) ? c : null,
    district: p.get("d"),
    focus: p.get("focus") === "1" || p.get("pnct") === "1",
    overlays: (p.get("pa") ?? "").split(",").filter(Boolean),
    hasMapView: p.has(MAP_HASH_KEY),
    bearing: Number(p.get(MAP_HASH_KEY)?.split("/")[3]) || 0,
    list: p.get("list"),
    check: p.get("chk"),
    hazard: p.get("hz") === "1",
    services: p.get("sv") === "1",
  };
}

/** `hash` with `update` applied (null or "" removes a key), without the leading "#". */
export function formatHash(hash: string, update: Partial<Record<HashKey, string | null>>): string {
  const p = params(hash);
  for (const [k, v] of Object.entries(update)) {
    if (v === null || v === undefined || v === "") p.delete(k);
    else p.set(k, v);
  }
  // URLSearchParams encodes "/" (map=z/lat/lng) and "," (land=a,b); keep them readable.
  return p.toString().replace(/%2F/g, "/").replace(/%2C/g, ",");
}

export function writeHash(update: Partial<Record<HashKey, string | null>>): void {
  const hash = formatHash(window.location.hash, update);
  const url = `${window.location.pathname}${window.location.search}${hash ? `#${hash}` : ""}`;
  window.history.replaceState(window.history.state, "", url);
}
