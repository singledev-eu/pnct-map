/**
 * Cloudflare Web Analytics (cookieless, no personal data): one beacon script per page load, added from
 * here rather than as a static tag, so that our own visits stay out of the figures. It is skipped
 *   - in a build without a site token (../analytics.ts), the default;
 *   - in an automated browser (navigator.webdriver: Playwright and the like);
 *   - in a browser that opted out: localStorage "pnct-map:no-analytics" is "1". ?analytics=off sets that,
 *     ?analytics=on removes it.
 *
 * What it can and cannot measure: page loads, referrers (e.g. facebook.com), countries, devices
 * and Core Web Vitals. Cloudflare does not record query strings, so utm_* values are not
 * reported, and its SPA mode doesn't support hash routing, so per-parish views (#… in the URL)
 * aren't either (README, "Analytics").
 */
export const NO_ANALYTICS_KEY = "pnct-map:no-analytics";
export const ANALYTICS_PARAM = "analytics";
export const BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";

type GetStorage = () => Storage;

function optedOut(storage: GetStorage): boolean {
  try {
    return storage().getItem(NO_ANALYTICS_KEY) === "1";
  } catch {
    return false; // storage unavailable: nothing was ever stored
  }
}

/** Whether this browser's visits are counted. */
export const analyticsAllowed = (webdriver: boolean | undefined = navigator.webdriver, storage: GetStorage = () => window.localStorage): boolean =>
  webdriver !== true && !optedOut(storage);

/** Stores (off) or removes (on) the opt-out. False if the browser wouldn't keep it. */
export function saveAnalyticsChoice(param: "off" | "on", storage: GetStorage = () => window.localStorage): boolean {
  try {
    if (param === "off") storage().setItem(NO_ANALYTICS_KEY, "1");
    else storage().removeItem(NO_ANALYTICS_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Applies ?analytics=off|on and takes it out of the URL (other parameters and the hash stay). Null without one; any other value is left alone. */
export function takeAnalyticsParam(): { param: "off" | "on"; saved: boolean } | null {
  const url = new URL(window.location.href);
  const param = url.searchParams.get(ANALYTICS_PARAM);
  if (param !== "off" && param !== "on") return null;
  const saved = saveAnalyticsChoice(param);
  url.searchParams.delete(ANALYTICS_PARAM);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  return { param, saved };
}

/** Adds the beacon if there is a token and this browser's visits are counted. Called once, by main.ts. */
export function loadBeacon(token: string): void {
  if (!token || !analyticsAllowed()) return;
  const script = document.createElement("script");
  script.src = BEACON_SRC;
  // spa: false counts real page loads only (the app rewrites its URL with replaceState as you browse).
  script.setAttribute("data-cf-beacon", JSON.stringify({ token, spa: false }));
  document.body.append(script);
}
