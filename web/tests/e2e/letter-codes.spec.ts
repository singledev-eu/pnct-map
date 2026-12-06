import { expect, test, trackErrors, waitForParishView } from "./helpers";

// CAOP parish codes are not all digits: Barcelos has 0302FA–0302FN and Guimarães 0308FA–0308FE. The hash
// used to drop them (#f= accepted only 6 digits), and feature-state ids were parseInt(code, 10), so every
// Barcelos letter code got id 302 and selecting one lit up all of them (data.ts featureId).

const CODE = "0302FA";
const NAME = "União das freguesias de Milhazes, Vilar de Figos e Faria";
const SIBLING = "0302FB"; // same prefix: the parish that shared id 302 before the fix

test("#f= with a letter code selects that parish, and only it", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto(`/#f=${CODE}`);
  await waitForParishView(page);

  await expect(page.getByTestId("panel-title")).toHaveText(NAME);
  expect(page.url()).toContain(`f=${CODE}`);

  const state = (code: string) =>
    page.evaluate((code) => {
      // data.ts featureId: base 36 for a code with letters.
      const id = /^\d+$/.test(code) ? Number.parseInt(code, 10) : Number.parseInt(code, 36);
      return window.pnctMap.getFeatureState({ source: "parishes", id }).selected === true;
    }, code);
  expect(await state(CODE)).toBe(true);
  expect(await state(SIBLING)).toBe(false);
  expect(errors).toEqual([]);
});

for (const bad of ["0302ZZ", "0302FZ"]) test(`an invalid or unknown #f= code (${bad}) selects nothing`, async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto(`/#f=${bad}`);
  await waitForParishView(page);
  await expect(page.getByTestId("panel-title")).toHaveCount(0);
  expect(errors).toEqual([]);
});
