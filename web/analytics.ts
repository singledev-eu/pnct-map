/**
 * The Cloudflare Web Analytics site token, build side. It comes from the environment
 * (CF_WEB_ANALYTICS_TOKEN, or web/.env.production.local, which is gitignored), never from the code;
 * vite.config.ts compiles it into the bundle as __CF_WEB_ANALYTICS_TOKEN__. Without it ("") the build has
 * no analytics, which is the default. src/analytics.ts decides at run time whether to load the beacon.
 */

// 32 hex characters in the dashboard's snippet; checked loosely, so it can only be a plain token.
const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;

/** The configured token, "" for none; throws for something that can't be one. */
export function siteToken(token: string | undefined): string {
  const t = token?.trim() ?? "";
  if (t && !TOKEN.test(t)) throw new Error("CF_WEB_ANALYTICS_TOKEN must be the site token from the Cloudflare Web Analytics dashboard (letters and digits only)");
  return t;
}
