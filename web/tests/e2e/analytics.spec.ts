import type { BrowserContext, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expect, test, trackErrors, waitForParishes } from "./helpers";

// Cloudflare Web Analytics (src/analytics.ts): a normal visitor loads the beacon once; an automated or
// opted-out browser never does. The e2e build has a made-up token; nothing here reaches Cloudflare: the
// beacon is answered with an empty script, on top of helpers.ts's block (later routes take precedence).

const KEY = "pnct-map:no-analytics";
const OFF = { en: "Visit statistics are off in this browser", pt: "Estatísticas de visitas desativadas neste navegador" };
const ON = "Visit statistics are on in this browser";
const beaconTags = (page: Page) => page.locator("script[data-cf-beacon]");
const flag = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);

/** Counts the requests to cloudflareinsights.com. */
async function record(context: BrowserContext): Promise<string[]> {
  const requests: string[] = [];
  await context.route(/cloudflareinsights\.com/, (route) => {
    requests.push(route.request().url());
    return route.fulfill({ contentType: "text/javascript", body: "" });
  });
  return requests;
}

/** Playwright's browser, seen by the page as a visitor's: navigator.webdriver is false. */
const asVisitor = (context: BrowserContext) =>
  context.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false, configurable: true }));

test("a normal visitor loads the beacon once, under the deployed CSP", async ({ context, page }) => {
  await asVisitor(context);
  const requests = await record(context);
  const errors = trackErrors(page);
  // The local server doesn't send public/_headers: put its CSP on the page.
  const csp = readFileSync(new URL("../../public/_headers", import.meta.url), "utf8").match(/Content-Security-Policy: (.*)/)![1];
  await page.route((url) => url.pathname === "/", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": csp } });
  });
  await page.goto("/");
  await waitForParishes(page);
  await expect(beaconTags(page)).toHaveCount(1);
  const config = JSON.parse((await beaconTags(page).getAttribute("data-cf-beacon"))!);
  expect(config).toEqual({ token: expect.stringMatching(/^[\w-]{16,}$/), spa: false });
  // Browsing inside the app isn't a new page load.
  await page.getByTestId("lang-pt").click();
  await page.evaluate(() => (window.location.hash = "f=170810"));
  await expect(page.getByTestId("panel")).toBeVisible();
  await expect(beaconTags(page)).toHaveCount(1);
  expect(requests).toEqual(["https://static.cloudflareinsights.com/beacon.min.js"]);
  await expect(page.getByTestId("notice")).toBeHidden();
  expect(errors).toEqual([]);
});

test("an automated browser never loads it", async ({ context, page }) => {
  const requests = await record(context);
  await page.goto("/");
  await waitForParishes(page);
  expect(await page.evaluate(() => navigator.webdriver)).toBe(true);
  await expect(beaconTags(page)).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("?analytics=off opts out from that visit on, and ?analytics=on back in; the rest of the URL stays", async ({ context, page }) => {
  await asVisitor(context);
  const requests = await record(context);
  await page.goto("/?analytics=off&lang=en#f=170810");
  await expect(page.getByTestId("notice")).toHaveText(OFF.en);
  await expect(page.getByTestId("notice")).toBeVisible();
  await waitForParishes(page);
  const url = new URL(page.url());
  expect(url.search).toBe("?lang=en");
  expect(new URLSearchParams(url.hash.slice(1)).get("f")).toBe("170810");
  expect(await flag(page)).toBe("1");
  await expect(page.getByTestId("notice")).toBeHidden(); // it goes away by itself

  await page.reload();
  await waitForParishes(page);
  await expect(beaconTags(page)).toHaveCount(0);
  await expect(page.getByTestId("notice")).toBeHidden();
  expect(requests).toEqual([]);

  await page.goto("/?lang=en&analytics=on");
  await expect(page.getByTestId("notice")).toHaveText(ON);
  await waitForParishes(page);
  expect(new URL(page.url()).search).toBe("?lang=en");
  expect(await flag(page)).toBeNull();
  await expect(beaconTags(page)).toHaveCount(1);
  expect(requests).toHaveLength(1);
});

test("the confirmation is in Portuguese on a PT page and fits a phone; an insight's path is kept", async ({ context, page }) => {
  await asVisitor(context);
  const requests = await record(context);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/i/some_insight?lang=pt&analytics=off");
  const notice = page.getByTestId("notice");
  await expect(notice).toHaveText(OFF.pt);
  await expect(notice).toHaveCSS("opacity", "1");
  const box = (await notice.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(page.url()).toMatch(/\/i\/some_insight\?lang=pt(#|$)/);
  await expect(beaconTags(page)).toHaveCount(0);
  expect(requests).toEqual([]);
});
