// "Open in Google Maps" review: the toolbar link and the panel links on phone (375×667) and desktop
// (1440×900), light and dark, EN and PT, with a parish selected in 3D (search) and a land check near
// Monsanto. Prints a table of every Google Maps href and the map's own centre/zoom, for comparing
// the framing with Google (docs/reports/google-maps-link.md).
// Usage (preview server running on :4173, or SHOT_BASE): node scripts/gmaps_shots.mjs [out-dir]
// Files: <out-dir>/<device>-<scheme>-<lang>-<view>.png (default out-dir: ../.artifacts/gmaps)
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium } = await import("@playwright/test");
import { mkdirSync } from "node:fs";
import { waitForSettled } from "./settled.mjs";
import { blockAnalytics } from "./block-analytics.mjs";

const BASE = process.env.SHOT_BASE ?? "http://localhost:4173/";
const out = process.argv[2] ?? new URL("../../.artifacts/gmaps", import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

const VIEWS = {
  // No selection: the legend header with the toolbar link (phones: the legend is under the sheet otherwise).
  toolbar: { hash: "", act: async () => {} },
  // Search selects and frames the parish in 3D (tilted, slab raised).
  parish3d: {
    hash: "",
    act: async (page) => {
      await page.fill("#search-input", "Monsanto e Idanha");
      await page.locator('#search-list li[role="option"]').filter({ hasText: /Idanha-a-Nova/ }).first().click();
      await page.waitForSelector('[data-testid="gmaps-view-link"]', { state: "attached" });
    },
  },
  // A land check near Monsanto (Idanha-a-Nova), from a link: centred, at least zoom 12 is not forced.
  check: {
    hash: "#chk=40.03900,-7.11400",
    act: async (page, device) => {
      await page.waitForSelector('[data-testid="gmaps-check-link"]', { state: "attached" });
      // Phones open the report as a one-row peek: expand it so the link shows.
      if (device === "phone") await page.click('[data-testid="check-peek"]');
    },
  },
};

const browser = await chromium.launch({ channel: "chromium" });
const rows = [];
for (const [device, options] of Object.entries(DEVICES)) {
  for (const scheme of ["light", "dark"]) {
    for (const lang of ["en", "pt"]) {
      for (const [view, spec] of Object.entries(VIEWS)) {
        const context = await browser.newContext({ ...options, colorScheme: scheme });
        await blockAnalytics(context);
        const page = await context.newPage();
        // No first-visit intro over the toolbar.
        await page.addInitScript(() => localStorage.setItem("pnct-map:intro", "dismissed"));
        await page.goto(`${BASE}?lang=${lang}${spec.hash}`);
        await waitForSettled(page, scheme);
        await spec.act(page, device);
        await waitForSettled(page, scheme);
        const path = `${out}/${device}-${scheme}-${lang}-${view}.png`;
        await page.screenshot({ path });
        rows.push(
          await page.evaluate(
            ({ device, scheme, lang, view }) => {
              const m = window.pnctMap;
              const c = m.getCenter();
              const href = (id) => document.querySelector(`[data-testid="${id}"]`)?.getAttribute("href") ?? "";
              const q = (u) => (u ? new URL(u).searchParams : null);
              const tb = q(href("gmaps-view"));
              const panel = q(href("gmaps-view-link")) ?? q(href("gmaps-check-link"));
              return {
                shot: `${device}-${scheme}-${lang}-${view}`,
                map: `${c.lat.toFixed(5)},${c.lng.toFixed(5)} z${m.getZoom().toFixed(2)} p${m.getPitch().toFixed(0)}`,
                toolbar: tb ? `${tb.get("center")} z${tb.get("zoom")}` : "",
                panel: panel ? `${panel.get("center")} z${panel.get("zoom")}` : "",
                label: document.querySelector('[data-testid="gmaps-view"]')?.getAttribute("aria-label")?.slice(0, 40) ?? "",
              };
            },
            { device, scheme, lang, view },
          ),
        );
        console.log(path);
        await context.close();
      }
    }
  }
}
await browser.close();
console.table(rows);
