// Post-deploy check of a deployed site: the letter-code deep link (#f=0302FA) on a phone and on desktop,
// the land check hazard note after a real tap near Monsanto (phone, EN/PT × light/dark, with the sheet
// at peek, half and full), and the About dialog's note (EN/PT). Prints where the hazard class, the note
// and the services heading sit relative to the visible part of the sheet.
// Usage: SHOT_BASE=https://preview.pnct-map.pages.dev/ node scripts/deploy_check_shots.mjs <out-dir>
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium } = await import("@playwright/test");
import { mkdirSync } from "node:fs";
import { waitForSettled } from "./settled.mjs";
import { blockAnalytics } from "./block-analytics.mjs";

const BASE = process.env.SHOT_BASE ?? "http://localhost:4173/";
const out = process.argv[2];
if (!out) throw new Error("usage: node scripts/deploy_check_shots.mjs <out-dir>");
mkdirSync(out, { recursive: true });

const PHONE = { viewport: { width: 375, height: 667 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const LETTER = ["0302FA", "0302FB", "0302FC", "0302FD", "0302FF", "0302FG", "0302FH", "0302FI", "0302FJ", "0302FK", "0302FL", "0302FM", "0302FN"];
const MONSANTO = [-7.1, 40.05]; // rural land just east of Monsanto (Idanha-a-Nova)

const ONLY = process.env.ONLY ?? "letter,check,about";
const browser = await chromium.launch({ channel: "chromium" });
const newPage = async (opts, scheme = "light") => {
  const context = await browser.newContext({ ...opts, colorScheme: scheme });
  await blockAnalytics(context);
  return context.newPage();
};

// 1. Letter code.
for (const [device, opts] of ONLY.includes("letter") ? [["phone", PHONE], ["desktop", DESKTOP]] : []) {
  const page = await newPage(opts);
  await page.goto(`${BASE}#f=0302FA`);
  await waitForSettled(page, "light");
  const r = await page.evaluate((codes) => {
    const id = (c) => (/^\d+$/.test(c) ? Number.parseInt(c, 10) : Number.parseInt(c, 36));
    const sel = codes.filter((c) => window.pnctMap.getFeatureState({ source: "parishes", id: id(c) }).selected === true);
    return { title: document.querySelector('[data-testid="panel-title"]')?.textContent, hash: location.hash, selected: sel, id302: window.pnctMap.getFeatureState({ source: "parishes", id: 302 }) };
  }, LETTER);
  await page.screenshot({ path: `${out}/letter-${device}.png` });
  console.log(`letter-${device}:`, JSON.stringify(r));
  await page.context().close();
}

// 2. Land check after a tap, phone.
const where = (page) =>
  page.evaluate(() => {
    const panel = document.querySelector('[data-testid="panel"]').getBoundingClientRect();
    const visibleTop = Math.max(panel.top, 0), visibleBottom = Math.min(panel.bottom, innerHeight);
    const pos = (sel) => {
      const el = document.querySelector(sel);
      if (!el || !el.getClientRects().length) return "absent";
      const b = el.getBoundingClientRect();
      const state = b.bottom <= visibleBottom && b.top >= visibleTop ? "visible" : b.top < visibleBottom && b.bottom > visibleTop ? "partly" : "below";
      return `${state} (top ${Math.round(b.top)}, bottom ${Math.round(b.bottom)})`;
    };
    return {
      sheet: document.querySelector('[data-testid="panel"]').dataset.sheet,
      visible: `${Math.round(visibleTop)}–${Math.round(visibleBottom)}`,
      parish: document.querySelector('[data-testid="panel-title"]')?.textContent,
      hazardClass: pos('[data-testid="check-hazard"]'),
      note: pos(".check-hazard .disclaimer"),
      noteHeight: Math.round(document.querySelector(".check-hazard .disclaimer")?.getBoundingClientRect().height ?? 0),
      services: pos('[data-testid="check-nearby"] h3'),
    };
  });

for (const lang of ONLY.includes("check") ? ["en", "pt"] : []) {
  for (const scheme of ["light", "dark"]) {
    const page = await newPage(PHONE, scheme);
    await page.goto(`${BASE}?lang=${lang}#map=10/40.05/-7.1`);
    await waitForSettled(page, scheme);
    await page.click('[data-testid="check-button"]').catch(() => page.click("#check-button"));
    const [x, y] = await page.evaluate((p) => Object.values(window.pnctMap.project(p)), MONSANTO);
    await page.touchscreen.tap(x, y);
    await page.waitForSelector('[data-testid="check-hazard"]', { state: "attached", timeout: 30_000 });
    await page.waitForSelector('[data-testid="nearby-from"]', { state: "attached", timeout: 30_000 }).catch(() => {});
    await waitForSettled(page, scheme);
    const tag = `check-${lang}-${scheme}`;
    await page.screenshot({ path: `${out}/${tag}-1-peek.png` });
    console.log(tag, "peek", JSON.stringify(await where(page)));
    await page.click('[data-testid="check-peek"]');
    await waitForSettled(page, scheme);
    await page.screenshot({ path: `${out}/${tag}-2-half.png` });
    console.log(tag, "half", JSON.stringify(await where(page)));
    await page.click('[data-testid="sheet-handle"]');
    await waitForSettled(page, scheme);
    await page.screenshot({ path: `${out}/${tag}-3-full.png` });
    console.log(tag, "full", JSON.stringify(await where(page)), await page.evaluate(() => location.hash));
    await page.context().close();
  }
}

// 3. About dialog, phone.
for (const lang of ONLY.includes("about") ? ["en", "pt"] : []) {
  const page = await newPage(PHONE);
  await page.goto(`${BASE}?lang=${lang}`);
  await waitForSettled(page, "light");
  // Phones start with the legend collapsed; About is at its foot.
  if (!(await page.locator("#about-open").isVisible())) await page.click("#legend-toggle");
  await page.click("#about-open");
  const note = page.locator('[data-testid="about-hazard"]');
  await note.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/about-${lang}.png` });
  console.log(`about-${lang}:`, (await note.textContent()).slice(0, 80), "…");
  await page.context().close();
}
await browser.close();
