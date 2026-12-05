import type { Page } from "@playwright/test";
import { expect, test, trackErrors, waitForParishView } from "./helpers";

// The layer stack (src/layerstack.ts): a parish's map sheets in a dialog over the map, as an exploded
// 3D stack or side by side. Water and roads are drawn from the basemap's vector tiles by a hidden map.
const MILFONTES = "021111";
const READY_TIMEOUT = 60_000;

const stack = (page: Page) => page.getByTestId("layer-stack");

async function openStack(page: Page, code = MILFONTES): Promise<void> {
  await page.goto(`/#f=${code}`);
  await waitForParishView(page);
  await page.getByTestId("panel").getByTestId("layers-button").click();
  await expect(stack(page)).toBeVisible();
  await expect(stack(page)).toHaveAttribute("data-stack-ready", "true", { timeout: READY_TIMEOUT });
}

test("Layers opens the stack: 4 sheets with chips, drawn, titled and credited", async ({ page }) => {
  const errors = trackErrors(page);
  await openStack(page);
  await expect(stack(page)).toHaveAttribute("data-layout", "stack");
  await expect(page.getByTestId("layer-stack-title")).toHaveText("Vila Nova de Milfontes");
  // The dialog is named by the parish name.
  await expect(page.getByRole("dialog", { name: "Vila Nova de Milfontes" })).toBeVisible();

  const sheets = page.getByTestId("layer-stack-sheet");
  await expect(sheets).toHaveCount(4);
  expect(await sheets.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.sheet))).toEqual(["base", "water", "roads", "outline"]);
  const chips = page.getByTestId("layer-stack-chip");
  await expect(chips).toHaveCount(4);
  await expect(chips.nth(0)).toContainText("01");
  await expect(chips.nth(1)).toContainText("Water");
  await expect(chips.nth(2)).toContainText("Roads & rail");
  await expect(chips.nth(3)).toContainText("04");
  // Milfontes has mapped water and roads: every sheet is drawn, none empty or failed.
  for (const s of await sheets.all()) await expect(s).toHaveAttribute("data-state", "ready");
  await expect(sheets.nth(1)).toHaveAccessibleName("Sheet 2 of 4: Water");

  // The credit carries the boundaries and basemap sources, with links.
  const credit = page.getByTestId("layer-stack-credit");
  await expect(credit).toContainText("CAOP 2025");
  for (const host of ["dgterritorio.gov.pt", "openfreemap.org", "openmaptiles.org", "openstreetmap.org/copyright"]) {
    await expect(credit.locator(`a[href*="${host}"]`)).toHaveCount(1);
  }

  // The hidden map is gone once the sheets are drawn, and the timing mark is there.
  await expect(page.locator(".ls-offscreen")).toHaveCount(0);
  expect(await page.evaluate(() => performance.getEntriesByName("layerstack").length)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("Esc closes the stack and focus returns to the Layers button", async ({ page }) => {
  await openStack(page);
  await page.keyboard.press("Escape");
  await expect(stack(page)).toHaveCount(0);
  await expect(page.getByTestId("layers-button")).toBeFocused();
  // The selection is unchanged.
  await expect(page).toHaveURL(new RegExp(`f=${MILFONTES}`));
});

test("Back to map closes the stack; the Flat toggle lays the sheets side by side", async ({ page }) => {
  await openStack(page);
  const flat = page.getByTestId("layer-stack-flat");
  await flat.click();
  await expect(stack(page)).toHaveAttribute("data-layout", "flat");
  await expect(flat).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("layer-stack-stack")).toHaveAttribute("aria-pressed", "false");
  // Side by side: four sheets on one row at 1440 px.
  const tops = await page.getByTestId("layer-stack-sheet").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  await page.getByTestId("layer-stack-stack").click();
  await expect(stack(page)).toHaveAttribute("data-layout", "stack");

  await page.getByTestId("layer-stack-back").click();
  await expect(stack(page)).toHaveCount(0);
  await expect(page.getByTestId("layers-button")).toBeFocused();
});

test("a sheet lifts on keyboard focus and Enter keeps it raised", async ({ page }) => {
  await openStack(page);
  const water = page.locator('[data-sheet="water"]');
  await water.focus();
  await page.keyboard.press("Enter");
  await expect(water).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-sheet="roads"]')).toHaveAttribute("aria-pressed", "false");
});

test("a theme switch while open redraws the sheets", async ({ page }) => {
  await openStack(page);
  const readyMarks = () => page.evaluate(() => performance.getEntriesByName("layerstack:ready").length);
  expect(await readyMarks()).toBe(1);
  await page.emulateMedia({ colorScheme: "dark" }); // the theme is Auto: it follows the system
  await expect.poll(readyMarks, { timeout: READY_TIMEOUT }).toBe(2);
  await expect(stack(page)).toHaveAttribute("data-stack-ready", "true");
});

test("reduced motion: the flat layout only, without the Stack toggle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStack(page);
  await expect(stack(page)).toHaveAttribute("data-layout", "flat");
  await expect(page.getByTestId("layer-stack-stack")).toBeHidden();
  await expect(page.getByTestId("layer-stack-flat")).toBeHidden();
});

test.describe("phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test("the stack fits the screen, its buttons are 44 px tap targets", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(`/#f=${MILFONTES}`);
    await waitForParishView(page);
    await page.getByTestId("panel").getByTestId("layers-button").tap();
    await expect(stack(page)).toHaveAttribute("data-stack-ready", "true", { timeout: READY_TIMEOUT });
    const box = (await stack(page).boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(375);
    expect(box.height).toBeLessThanOrEqual(812);
    for (const id of ["layer-stack-back", "layer-stack-stack", "layer-stack-flat"]) {
      expect((await page.getByTestId(id).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // Every chip is on screen, in both layouts.
    for (const layout of ["stack", "flat"]) {
      await page.getByTestId(`layer-stack-${layout}`).tap();
      for (const chip of await page.getByTestId("layer-stack-chip").all()) {
        const b = (await chip.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(375);
      }
    }
    // No horizontal scroll inside the dialog.
    expect(await stack(page).evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    await page.getByTestId("layer-stack-back").tap();
    await expect(stack(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
