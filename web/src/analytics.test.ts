import { describe, expect, it } from "vitest";
import headers from "../public/_headers?raw";
import html from "../index.html?raw";
import { siteToken } from "../analytics";
import { analyticsAllowed, BEACON_SRC, NO_ANALYTICS_KEY, saveAnalyticsChoice } from "./analytics";
import { ANALYTICS_URL } from "../scripts/block-analytics.mjs";

const TOKEN = "0123456789abcdef0123456789abcdef";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  return { data, get: () => storage as unknown as Storage };
}
const blocked = (): Storage => {
  throw new DOMException("no localStorage", "SecurityError");
};

describe("Cloudflare Web Analytics", () => {
  it("takes the token from the build's environment: none by default, and nothing that isn't a site token", () => {
    expect(siteToken(undefined)).toBe("");
    expect(siteToken("  ")).toBe("");
    expect(siteToken(` ${TOKEN} `)).toBe(TOKEN);
    expect(() => siteToken('abc"}<script>')).toThrow(/site token/);
    expect(() => siteToken("short")).toThrow(/site token/);
  });

  it("counts a normal browser, but not an automated or an opted-out one", () => {
    expect(analyticsAllowed(false, fakeStorage().get)).toBe(true);
    expect(analyticsAllowed(false, fakeStorage({ [NO_ANALYTICS_KEY]: "0" }).get)).toBe(true);
    expect(analyticsAllowed(false, blocked)).toBe(true);
    expect(analyticsAllowed(true, fakeStorage().get)).toBe(false);
    expect(analyticsAllowed(false, fakeStorage({ [NO_ANALYTICS_KEY]: "1" }).get)).toBe(false);
  });

  it("stores the opt-out, removes it, and says when it can't", () => {
    const s = fakeStorage();
    expect(saveAnalyticsChoice("off", s.get)).toBe(true);
    expect(s.data.get("pnct-map:no-analytics")).toBe("1");
    expect(saveAnalyticsChoice("on", s.get)).toBe(true);
    expect(s.data.size).toBe(0);
    expect(saveAnalyticsChoice("off", blocked)).toBe(false);
  });

  it("is allowed by the CSP, which stays strict: only the beacon's origin and its reporting endpoint", () => {
    const csp = headers.match(/Content-Security-Policy: (.*)/)![1];
    expect(csp).toMatch(/script-src 'self' 'sha256-[\w+/=]+' https:\/\/static\.cloudflareinsights\.com;/);
    expect(csp).toMatch(/connect-src [^;]*https:\/\/cloudflareinsights\.com/);
    expect(csp).not.toMatch(/unsafe-|\*/);
  });

  it("has no static beacon tag, and never a token in the repo's code", async () => {
    expect(html).not.toContain("cloudflareinsights");
    const config = await import("../vite.config.ts?raw");
    expect(String(config.default)).not.toMatch(/[0-9a-f]{32}/i);
  });

  it("is blocked in every script and spec that opens its own browser context", () => {
    for (const url of [BEACON_SRC, "https://cloudflareinsights.com/cdn-cgi/rum"]) expect(url).toMatch(ANALYTICS_URL);
    expect("https://example.org/?u=https://cloudflareinsights.com/").not.toMatch(ANALYTICS_URL);
    const files = {
      ...import.meta.glob<string>("../scripts/*.mjs", { query: "?raw", import: "default", eager: true }),
      ...import.meta.glob<string>("../../promo/*.mjs", { query: "?raw", import: "default", eager: true }),
      ...import.meta.glob<string>("../tests/e2e/*.ts", { query: "?raw", import: "default", eager: true }),
    };
    const count = (src: string, re: RegExp) => (src.match(re) ?? []).length;
    const opening = Object.entries(files).filter(([, src]) => /browser\.new(Context|Page)\(/.test(src));
    expect(opening.length).toBeGreaterThan(25);
    const missing = opening.filter(([, src]) => count(src, /await blockAnalytics\(/g) < count(src, /browser\.new(Context|Page)\(/g));
    expect(missing.map(([name]) => name)).toEqual([]);
  });
});
