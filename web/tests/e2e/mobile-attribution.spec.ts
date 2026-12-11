import type { Locator } from "@playwright/test";
import { expect, test, trackErrors, waitForParishes } from "./helpers";

// The MapLibre attribution must never cover the legend on phones: compact (ⓘ) and collapsed by
// default at ≤ 640 px, the full text one tap away, and the expanded text in a full-width card above
// the legend.

// The protected-areas credits (ICNF, EEA) come from web/data/protected.meta.json; the wildfire hazard
// credit (ICNF, the land check) from web/data/landcheck.meta.json.
const ATTRIBUTION_TEXT =
  "Boundaries: CAOP 2025 © DGT (CC BY 4.0) | Wildfire hazard: © ICNF | SNS emergency services: SNS (CC BY 4.0) | OpenFreeMap © OpenMapTiles Data from OpenStreetMap | Protected areas: RNAP © ICNF · Natura © EEA (CC BY 4.0)";
const PROTECTED_LINKS = ["https://sigservices.icnf.pt/server/rest/services/BDG/RNAP/MapServer", "https://sdi.eea.europa.eu/catalogue/srv/api/records/91357f39-7866-41ce-b447-43905c364ec8"];
const HAZARD_LINK = "https://geocatalogo.icnf.pt/catalogo_tema5.html";
// Nearby services: the SNS emergency list (docs/nearby-services/DATA.md). OSM is credited by the basemap line.
const SNS_LINK = "https://dados.gov.pt/pt/datasets/caracterizacao-das-valencias-de-urgencia-1/";
const ATTRIBUTION_LINKS = [HAZARD_LINK, SNS_LINK, "https://openfreemap.org/", "https://www.openmaptiles.org/", "https://www.openstreetmap.org/copyright", ...PROTECTED_LINKS];
// The bottom sheet covers the map attribution while it is open, so it carries the same credits.
const SHEET_CREDIT_TEXT = "Boundaries CAOP 2025 © DGT, CC BY 4.0 · OpenFreeMap · © OpenMapTiles · © OpenStreetMap · Protected areas RNAP © ICNF · Natura © EEA · Wildfire hazard © ICNF · SNS emergency services: SNS (CC BY 4.0)";
const SHEET_CREDIT_LINKS: [string, string][] = [
  ["CAOP 2025", "https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop"],
  ["OpenFreeMap", "https://openfreemap.org/"],
  ["OpenMapTiles", "https://www.openmaptiles.org/"],
  ["OpenStreetMap", "https://www.openstreetmap.org/copyright"],
  ["RNAP\u00a0©\u00a0ICNF", PROTECTED_LINKS[0]],
  ["Natura\u00a0©\u00a0EEA", PROTECTED_LINKS[1]],
  ["©\u00a0ICNF", HAZARD_LINK],
  ["SNS\u00a0emergency\u00a0services:\u00a0SNS\u00a0(CC\u00a0BY\u00a04.0)", SNS_LINK],
];

async function expectApart(a: Locator, b: Locator): Promise<void> {
  const [ra, rb] = [await a.boundingBox(), await b.boundingBox()];
  expect(ra, "first element visible").not.toBeNull();
  expect(rb, "second element visible").not.toBeNull();
  const overlap =
    ra!.x < rb!.x + rb!.width && rb!.x < ra!.x + ra!.width && ra!.y < rb!.y + rb!.height && rb!.y < ra!.y + ra!.height;
  expect(overlap, `boxes overlap: ${JSON.stringify(ra)} vs ${JSON.stringify(rb)}`).toBe(false);
}

async function expectAttributionContent(attribution: Locator): Promise<void> {
  const inner = attribution.locator(".maplibregl-ctrl-attrib-inner");
  await expect(inner).toBeVisible();
  // The OpenFreeMap/OpenMapTiles/OSM part comes from the basemap's TileJSON, so allow it the same
  // time as the other map waits; basemap tiles and glyphs are not needed.
  await expect(inner).toHaveText(ATTRIBUTION_TEXT, { timeout: 30_000 });
  const hrefs = await inner.locator("a").evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
  expect(hrefs).toEqual(ATTRIBUTION_LINKS);
}

test.describe("phone portrait (390×844)", () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test("attribution is compact and collapsed, expands on tap, and never covers the legend", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await waitForParishes(page);

    const attribution = page.locator(".maplibregl-ctrl-attrib");
    const legend = page.locator(".legend");
    const button = page.locator(".maplibregl-ctrl-attrib-button");

    // Collapsed by default: just the ⓘ button.
    await expect(attribution).toHaveClass(/maplibregl-compact/);
    await expect(attribution).not.toHaveClass(/maplibregl-compact-show/);
    await expect(attribution.locator(".maplibregl-ctrl-attrib-inner")).toBeHidden();
    await expect(button).toBeVisible();
    await expectApart(attribution, legend);

    // One tap shows the full text with its links, beside the legend.
    await button.tap();
    await expect(attribution).toHaveClass(/maplibregl-compact-show/);
    await expectAttributionContent(attribution);
    await expectApart(attribution, legend);
    await expectApart(attribution, page.locator(".maplibregl-ctrl-group")); // zoom buttons
    // The expanded text is a full-width card above the legend and the controls; however many
    // credits it holds, it scrolls inside a capped box instead of growing under the toolbar, and the
    // ⓘ toggle stays tappable below it.
    await expectApart(attribution, page.locator(".toolbar"));

    // A second tap collapses it again.
    await button.tap();
    await expect(attribution).not.toHaveClass(/maplibregl-compact-show/);
    await expect(attribution.locator(".maplibregl-ctrl-attrib-inner")).toBeHidden();

    // With a parish open, the bottom sheet hides the map controls. Its credit line, behind the
    // header's © (collapsed like the map's compact attribution), has all four credits.
    await page.goto("/#f=170810");
    await expect(page.getByTestId("panel-title")).toHaveText("Vilarinho dos Freires");
    await expect(attribution).toBeHidden();
    const credit = page.getByTestId("sheet-credit");
    await expect(credit).toBeHidden();
    await page.getByTestId("sheet-credit-toggle").tap();
    await expect(credit).toBeVisible();
    await expect(credit).toHaveText(SHEET_CREDIT_TEXT);
    const links = await credit
      .locator("a")
      .evaluateAll((as) => as.map((a) => [a.textContent, (a as HTMLAnchorElement).href, (a as HTMLAnchorElement).target, (a as HTMLAnchorElement).rel]));
    expect(links).toEqual(SHEET_CREDIT_LINKS.map(([text, href]) => [text, href, "_blank", "noopener noreferrer"]));

    expect(errors).toEqual([]);
  });
});

// The expanded credits on phones: every credit fully readable (nothing clipped sideways, as when
// they were squeezed into the ~50 px beside the legend), clear of the toolbar, legend and zoom
// buttons, and inside the screen. PT is longer than EN, and 375×667 the shortest common screen.
for (const [width, height] of [
  [375, 667],
  [390, 844],
] as const) {
  for (const lang of ["en", "pt"] as const) {
    test.describe(`phone ${width}×${height}, ${lang.toUpperCase()}`, () => {
      test.use({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

      test("the expanded credits are readable: no word clipped sideways, clear of the toolbar", async ({ page }) => {
        const errors = trackErrors(page);
        await page.goto(`/?lang=${lang}`);
        await waitForParishes(page);
        const attribution = page.locator(".maplibregl-ctrl-attrib");
        const inner = attribution.locator(".maplibregl-ctrl-attrib-inner");
        await page.locator(".maplibregl-ctrl-attrib-button").tap();
        await expect(attribution).toHaveClass(/maplibregl-compact-show/);
        await expect(inner.getByText("OpenStreetMap")).toBeVisible({ timeout: 30_000 });

        const m = await inner.evaluate((box) => {
          const b = box.getBoundingClientRect();
          // The box and every credit in it: nothing wider than its box, no line box sticking out.
          const credits = [box, ...box.querySelectorAll<HTMLElement>("a, span, div")];
          return {
            sideways: credits.filter((el) => el.scrollWidth > el.clientWidth).map((el) => `${el.tagName}: ${el.textContent}`),
            outside: [...box.querySelectorAll("a")]
              .filter((a) => [...a.getClientRects()].some((r) => r.left < b.left - 0.5 || r.right > b.right + 0.5))
              .map((a) => a.textContent),
            inScreen: b.left >= 0 && b.top >= 0 && b.right <= window.innerWidth && b.bottom <= window.innerHeight,
          };
        });
        expect(m.sideways, "credit elements with scrollWidth > clientWidth").toEqual([]);
        expect(m.outside, "links sticking out of the credits box").toEqual([]);
        expect(m.inScreen, "credits box inside the screen").toBe(true);
        for (const other of [".toolbar", ".legend", ".maplibregl-ctrl-group", ".maplibregl-ctrl-attrib-button"]) {
          await expectApart(inner, page.locator(other));
        }
        // The ⓘ still collapses it.
        await page.locator(".maplibregl-ctrl-attrib-button").tap();
        await expect(inner).toBeHidden();
        expect(errors).toEqual([]);
      });
    });
  }
}

test.describe("phone landscape (844×390)", () => {
  test.use({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test("the full attribution line stays clear of the legend, also with the panel open", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/#f=170810");
    await waitForParishes(page);
    await expect(page.getByTestId("panel")).toBeVisible();

    const attribution = page.locator(".maplibregl-ctrl-attrib");
    await expect(attribution).not.toHaveClass(/maplibregl-compact/);
    await expectAttributionContent(attribution);
    await expectApart(attribution, page.locator(".legend"));
    await expectApart(attribution, page.getByTestId("panel"));
    await expectApart(page.locator(".toolbar"), page.getByTestId("panel"));

    expect(errors).toEqual([]);
  });
});
