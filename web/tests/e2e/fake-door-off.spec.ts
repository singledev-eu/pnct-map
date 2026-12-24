import { expect, test, waitForParishes } from "./helpers";

// The default build: the fake-door test is off (FAKE_DOOR in wrangler.toml, fakedoor-switch.ts). No price, no
// button, no request to /api, and About has the short privacy note. fake-door.spec.ts covers the build with it on.

const PANELS = [
  { name: "land check", hash: "#chk=39.92681,-8.15187" },
  { name: "parish", hash: "#f=170810" },
  { name: "concelho", hash: "#c=0505" },
] as const;

for (const lang of ["en", "pt"] as const) {
  for (const panel of PANELS) {
    test(`${lang.toUpperCase()}: ${panel.name} panel has no report button and calls no API`, async ({ page }) => {
      const api: string[] = [];
      page.on("request", (r) => {
        if (new URL(r.url()).pathname.startsWith("/api/")) api.push(r.url());
      });
      await page.goto(`/?lang=${lang}${panel.hash}`);
      await waitForParishes(page);
      await expect(page.getByTestId("panel")).toBeVisible();
      await expect(page.getByTestId("panel-title")).not.toBeEmpty();
      await expect(page.getByTestId("report-button")).toHaveCount(0);
      await expect(page.getByTestId("panel-cta")).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText(/€\s?19|19\s?€/);
      expect(api).toEqual([]);
    });
  }

  test(`${lang.toUpperCase()}: About has the short privacy note`, async ({ page }) => {
    await page.goto(`/?lang=${lang}`);
    await waitForParishes(page);
    const note = page.getByTestId("about-privacy");
    await expect(note.locator("li")).toHaveCount(2);
    await expect(note).toContainText("Cloudflare Web Analytics");
    await expect(note).toContainText("contact@singledev.eu");
  });
}
