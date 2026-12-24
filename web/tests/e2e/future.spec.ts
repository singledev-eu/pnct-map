import { expect, test, trackErrors, waitForParishes } from "./helpers";

// "The next 30 years" (src/future.ts): the collapsed section in the parish panel. The numbers are Barrancos'
// from web/data/future.json (scripts/build_future.py): CHELSA for the parish, Eurostat for its region.
const BARRANCOS = "020401";

test("the section loads on first open, with the warning on top, and the slider moves both blocks", async ({ page }) => {
  const errors = trackErrors(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(`/#f=${BARRANCOS}`);
  await waitForParishes(page);
  const section = page.getByTestId("future");
  await expect(section.locator("summary").first()).toHaveText("The next 30 years");
  expect(requests.some((u) => /\/future-[^/]*\.json/.test(u))).toBe(false);

  await section.locator("summary").first().click();
  await expect(section.getByTestId("future-warning")).toContainText("Not a forecast");
  await expect(section.getByTestId("future-year")).toHaveText("2055");
  const tmean = section.getByTestId("future-tmean");
  await expect(tmean.locator(".stat-value")).toHaveText("19.2 °C");
  await expect(tmean).toContainText("+2.2 °C from 17.0 °C in 1981–2010");
  await expect(tmean).toContainText("Five models: 19.1 to 20.2 °C");
  await expect(section).toContainText("average of 2041–2070");
  await expect(section.getByTestId("future-population")).toContainText("Baixo Alentejo");
  await expect(section.getByTestId("future-population")).toContainText("The whole region, not this parish");
  // the warning is above every number
  const warning = await section.getByTestId("future-warning").boundingBox();
  const values = await section.getByTestId("future-values").boundingBox();
  expect(warning!.y + warning!.height).toBeLessThanOrEqual(values!.y);

  await section.getByTestId("future-scenario").selectOption("ssp585");
  await expect(tmean.locator(".stat-value")).toHaveText("19.6 °C");

  const slider = section.getByTestId("future-slider");
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(section.getByTestId("future-year")).toHaveText("2025");
  await expect(section).toContainText("average of 2011–2040");
  await expect(section.getByTestId("future-population")).toContainText("starting point");
  await page.keyboard.press("ArrowRight");
  await expect(section.getByTestId("future-year")).toHaveText("2030");
  await expect(section.getByTestId("future-sources").getByRole("link", { name: /CHELSA/ })).toHaveAttribute("href", /envidat/);
  expect(errors).toEqual([]);
});

test("year and open state stay from parish to parish; Portuguese; no sideways scroll on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`/?lang=pt#f=${BARRANCOS}`);
  await waitForParishes(page);
  const section = page.getByTestId("future");
  await section.locator("summary").first().click();
  await expect(section.getByTestId("future-warning")).toContainText("Não é uma previsão");
  await section.getByTestId("future-slider").fill("2040");
  await page.evaluate(() => (location.hash = "#f=050520"));
  await expect(section.getByTestId("future-year")).toHaveText("2040");
  await expect(section.getByTestId("future-population")).toContainText("Beira Baixa");
  await expect(section.getByTestId("future-tmean")).toContainText(/\d+,\d °C/);
  const panel = page.locator("#panel");
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test("a failed download says so, and opening the section again tries again", async ({ page }) => {
  await page.route(/\/future-[^/]*\.json/, (r) => r.abort());
  await page.goto(`/#f=${BARRANCOS}`);
  await waitForParishes(page);
  const section = page.getByTestId("future");
  const summary = section.locator("summary").first();
  await summary.click();
  await expect(section.getByTestId("future-error")).toBeVisible();
  await page.unroute(/\/future-[^/]*\.json/);
  await summary.click();
  await summary.click();
  await expect(section.getByTestId("future-tmean")).toBeVisible();
});
