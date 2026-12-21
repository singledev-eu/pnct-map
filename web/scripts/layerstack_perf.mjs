// Layer stack timing (src/layerstack.ts): click on "Layers" → data-stack-ready, measured in the page
// (performance.measure "layerstack", from the click to the last sheet drawn), on the perf.mjs phone
// profile (Pixel 7, DevTools "Fast 3G", 4× CPU slowdown, cache disabled) and on an unthrottled desktop.
// Each run is a fresh browser; the map is loaded and settled before the click, so the time is the
// stack's own: the hidden map, its vector tiles, the four sheets. Then the stack is opened and closed
// N more times (cache on) and the console is checked for WebGL warnings (lost or too many contexts).
//
// Usage (preview server on :4173): node scripts/layerstack_perf.mjs [--runs 3] [--cycles 10] [--out path.json]
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium, devices } = await import("@playwright/test");
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { blockAnalytics } from "./block-analytics.mjs";

const { values: args } = parseArgs({
  options: {
    runs: { type: "string", default: "3" },
    cycles: { type: "string", default: "10" },
    url: { type: "string", default: "http://localhost:4173/" },
    out: { type: "string" },
  },
});
const RUNS = Math.max(1, Number(args.runs) || 3);
const CYCLES = Math.max(0, Number(args.cycles) || 0);
const NETWORK = { offline: false, latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 };
const PARISHES = { lisboa: "110665", mertola: "020904", milfontes: "021111" };
const PROFILES = {
  phone: { context: { ...devices["Pixel 7"] }, throttle: true },
  desktop: { context: { viewport: { width: 1440, height: 900 } }, throttle: false },
};

async function runOnce(profile, code) {
  const browser = await chromium.launch({ channel: "chromium" });
  const warnings = [];
  const errors = [];
  try {
    const context = await browser.newContext(PROFILES[profile].context);
    await blockAnalytics(context);
    await context.addInitScript(() => window.localStorage.setItem("pnct-map:intro", "dismissed"));
    const page = await context.newPage();
    page.on("console", (m) => {
      if (m.type() === "warning") warnings.push(m.text());
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    const tiles = [];
    context.on("requestfinished", (req) => req.url().endsWith(".pbf") && tiles.push(req.url()));
    await page.goto(`${args.url}#f=${code}`);
    await page.waitForFunction(() => document.body.dataset.ready === "true" && document.body.dataset.mapIdle === "true", null, { timeout: 180_000 });
    const before = tiles.length;
    const cdp = await context.newCDPSession(page);
    if (PROFILES[profile].throttle) {
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", NETWORK);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    await page.getByTestId("layers-button").click();
    await page.locator('[data-testid="layer-stack"][data-stack-ready="true"]').waitFor({ timeout: 180_000 });
    const ms = await page.evaluate(() => performance.getEntriesByName("layerstack").at(-1)?.duration);
    const states = await page.$$eval('[data-testid="layer-stack-sheet"]', (els) => els.map((e) => e.dataset.state));
    const stackTiles = tiles.length - before;
    if (PROFILES[profile].throttle) {
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    }
    // Open and close it CYCLES more times: no leaked hidden map, no WebGL context warnings.
    const cycles = [];
    for (let i = 0; i < CYCLES; i++) {
      await page.keyboard.press("Escape");
      await page.getByTestId("layers-button").click();
      await page.locator('[data-testid="layer-stack"][data-stack-ready="true"]').waitFor({ timeout: 60_000 });
      cycles.push(await page.evaluate(() => performance.getEntriesByName("layerstack").at(-1)?.duration));
    }
    await page.keyboard.press("Escape");
    const leftover = await page.locator(".ls-offscreen").count();
    const mainMapOk = await page.evaluate(() => !window.pnctMap.painter?.context?.gl?.isContextLost?.());
    return { profile, code, ms: Math.round(ms), states, stackTiles, cycles: cycles.map(Math.round), leftover, mainMapOk, warnings, errors };
  } finally {
    await browser.close();
  }
}

const results = [];
console.log("profile  parish     click→ready ms  tiles  sheets                      reopen median ms  offscreen left  main map GL ok  WebGL warnings");
for (const profile of Object.keys(PROFILES)) {
  for (const [name, code] of Object.entries(PARISHES)) {
    for (let i = 0; i < RUNS; i++) {
      const r = await runOnce(profile, code);
      results.push({ name, ...r });
      const cyc = [...r.cycles].sort((a, b) => a - b);
      const contextWarnings = r.warnings.filter((w) => /WebGL|context/i.test(w));
      const serious = contextWarnings.filter((w) => /too many|lost|CONTEXT_LOST/i.test(w));
      console.log(
        `${profile.padEnd(8)} ${name.padEnd(10)} ${String(r.ms).padStart(14)}  ${String(r.stackTiles).padStart(5)}  ${r.states.join(",").padEnd(26)}  ${String(cyc.length ? cyc[Math.floor((cyc.length - 1) / 2)] : "-").padStart(16)}  ${String(r.leftover).padStart(14)}  ${String(r.mainMapOk).padStart(14)}  ${contextWarnings.length} (${serious.length} lost/too many)` +
          (r.errors.length ? `  ERRORS: ${r.errors.join(" | ")}` : ""),
      );
    }
  }
}
const median = (list) => {
  const v = [...list].sort((a, b) => a - b);
  return v[Math.floor((v.length - 1) / 2)];
};
console.log("");
for (const profile of Object.keys(PROFILES)) {
  for (const name of Object.keys(PARISHES)) {
    const ms = results.filter((r) => r.profile === profile && r.name === name).map((r) => r.ms);
    console.log(`${profile} ${name}: median ${median(ms)} ms (min ${Math.min(...ms)}, max ${Math.max(...ms)}, n=${ms.length})`);
  }
}
const allWarnings = [...new Set(results.flatMap((r) => r.warnings.filter((w) => /WebGL|context/i.test(w)).map((w) => w.replace(/0x[0-9a-f]+/g, "0x…"))))];
console.log(`\ndistinct WebGL/context warnings:\n  ${allWarnings.join("\n  ") || "none"}`);
if (args.out) {
  writeFileSync(args.out, JSON.stringify({ network: NETWORK, cpu: 4, results }, null, 2));
  console.log(`wrote ${args.out}`);
}
