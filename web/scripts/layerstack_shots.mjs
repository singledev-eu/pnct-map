// Review shots for the layer stack (src/layerstack.ts): three parishes × Stack/Flat × light/dark ×
// 1440 and 375 px, plus one shot with a sheet lifted (hover). 1440 px in English, 375 px in Portuguese,
// so both string tables are seen. Usage (preview server on :4173):
//   node scripts/layerstack_shots.mjs [out-dir]     (default ../.artifacts/layer-stack)
// Files: <out-dir>/<parish>-<layout>-<scheme>-<width>.png, <out-dir>/hover-<parish>-<scheme>-<width>.png
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium } = await import("@playwright/test");
import { mkdirSync } from "node:fs";
import { waitForSettled } from "./settled.mjs";
import { blockAnalytics } from "./block-analytics.mjs";

const BASE = "http://localhost:4173/";
const out = process.argv[2] ?? "../.artifacts/layer-stack";
mkdirSync(out, { recursive: true });

// Dense urban, rural interior PNCT, coastal and river.
const PARISHES = { lisboa: "110665", mertola: "020904", milfontes: "021111" };
const SIZES = {
  1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "en-GB" },
  375: { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "pt-PT" },
};

/** The stack is drawn and its CSS transitions have ended. */
async function stackSettled(page) {
  await page.locator('[data-testid="layer-stack"][data-stack-ready="true"]').waitFor({ timeout: 90_000 });
  for (;;) {
    const running = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(document.getAnimations().length)))));
    if (!running) return;
  }
}

const browser = await chromium.launch({ channel: "chromium" });
for (const [width, options] of Object.entries(SIZES)) {
  for (const scheme of ["light", "dark"]) {
    for (const [name, code] of Object.entries(PARISHES)) {
      const context = await browser.newContext({ ...options, colorScheme: scheme });
      await blockAnalytics(context);
      await context.addInitScript(() => window.localStorage.setItem("pnct-map:intro", "dismissed"));
      const page = await context.newPage();
      await page.goto(`${BASE}#f=${code}`);
      await waitForSettled(page, scheme);
      await page.getByTestId("layers-button").click();
      await stackSettled(page);
      for (const layout of ["stack", "flat"]) {
        await page.getByTestId(`layer-stack-${layout}`).click();
        await stackSettled(page);
        const path = `${out}/${name}-${layout}-${scheme}-${width}.png`;
        await page.screenshot({ path });
        console.log(path);
      }
      if (name === "milfontes" && width === "1440") {
        await page.getByTestId("layer-stack-stack").click();
        await stackSettled(page);
        await page.locator('[data-sheet="water"] .ls-chip').hover();
        await stackSettled(page);
        const path = `${out}/hover-${name}-${scheme}-${width}.png`;
        await page.screenshot({ path });
        console.log(path);
      }
      await context.close();
    }
  }
}
await browser.close();
