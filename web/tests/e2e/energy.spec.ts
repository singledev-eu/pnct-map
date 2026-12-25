import { expect, test, trackErrors, waitForParishes } from "./helpers";

// "Mining and energy" (src/energy.ts): the collapsed section in the parish panel, from web/data/energy.json
// (scripts/build_energy.py, DGEG's register). Covas do Barroso has the lithium mine; Barrancos has nothing.
const COVAS_DO_BARROSO = "170208";

test("the section loads on first open, names the mine and its source, and stays open for the next parish", async ({ page }) => {
  const errors = trackErrors(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(`/#f=${COVAS_DO_BARROSO}`);
  await waitForParishes(page);
  const section = page.getByTestId("energy");
  await expect(section.locator("summary")).toHaveText("Mining and energy");
  expect(requests.some((u) => /\/energy-[^/]*\.json/.test(u))).toBe(false);

  await section.locator("summary").click();
  await expect(section.getByTestId("energy-area").filter({ hasText: "MINA DO BARROSO" })).toHaveCount(2);
  await expect(section).toContainText("feldspar, lithium, quartz");
  await expect(section.getByTestId("energy-note")).toContainText("Quarries");
  await expect(section.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");

  await page.evaluate(() => (location.hash = "#f=020401"));
  await expect(page.getByTestId("energy").getByTestId("energy-none")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a failed load says so, and opening the section again retries", async ({ page }) => {
  let fail = true;
  await page.route(/\/energy-[^/]*\.json/, (r) => (fail ? r.abort() : r.continue()));
  await page.goto(`/?lang=pt#f=${COVAS_DO_BARROSO}`);
  await waitForParishes(page);
  const section = page.getByTestId("energy");
  await section.locator("summary").click();
  await expect(section.getByTestId("energy-error")).toBeVisible();
  fail = false;
  await section.locator("summary").click();
  await section.locator("summary").click();
  await expect(section.getByTestId("energy-area").first()).toContainText("Área mineira");
});
