// Keeps our own automated browsers out of Cloudflare Web Analytics (README, "Analytics"): aborts every
// request to cloudflareinsights.com and its subdomains, i.e. the beacon script and its reports. The app
// already skips the beacon under automation (src/analytics.ts); this is the second lock, and the only one
// for a deployed build older than that. Every script or spec that opens its own browser context (or page)
// calls it before the first goto; src/analytics.test.ts fails for one that doesn't.
export const ANALYTICS_URL = /^https:\/\/([\w-]+\.)*cloudflareinsights\.com(:\d+)?\//;

/** `target`: a Playwright BrowserContext or Page. */
export const blockAnalytics = (target) => target.route(ANALYTICS_URL, (route) => route.abort());
