import { expect, searchAndPick, test, waitForParishes, waitForParishView, type Page } from "./helpers";

// "Open in Google Maps" (src/gmaps.ts): the toolbar link (legend header), the parish/concelho panel
// link (both: the visible map's centre, gmaps.ts visibleCenter) and the land check link (the checked
// point at Google zoom 17), on desktop and phone, in EN and PT. The expected centre comes from
// MapLibre itself: map.unproject of the visible area's middle (under the toolbar, left of the panel
// or above the sheet), which handles pitch and bearing on its own.

const LABEL = { en: "Open in Google Maps (satellite)", pt: "Abrir no Google Maps (satélite)" };
const VIEW_NAME = { en: /^Open this view in Google Maps \(satellite\)\. It opens flat and north-up/, pt: /^Abrir esta vista no Google Maps \(satélite\)\. Abre sem inclinação e com o norte para cima/ };
const CHECK = "40.03900,-7.11400"; // near Monsanto (Idanha-a-Nova)
const CHECK_URL = "https://www.google.com/maps/@?api=1&map_action=map&center=40.039,-7.114&zoom=17&basemap=satellite";

/** The parts of a Maps URL; fails on anything but the documented parameters. */
function parse(href: string | null) {
  expect(href).not.toBeNull();
  const url = new URL(href!);
  expect(url.origin + url.pathname).toBe("https://www.google.com/maps/@");
  expect([...url.searchParams.keys()]).toEqual(["api", "map_action", "center", "zoom", "basemap"]);
  expect(url.searchParams.get("api")).toBe("1");
  expect(url.searchParams.get("map_action")).toBe("map");
  expect(url.searchParams.get("basemap")).toBe("satellite");
  const [lat, lng] = url.searchParams.get("center")!.split(",").map(Number);
  return { lat, lng, zoom: Number(url.searchParams.get("zoom")) };
}

/** The ground point in the middle of the visible map, by MapLibre's own unproject, and the zoom. */
function visibleMiddle(page: Page) {
  return page.evaluate(() => {
    const m = window.pnctMap;
    const r = m.getContainer().getBoundingClientRect();
    const narrow = window.matchMedia("(max-width: 640px)").matches;
    const box = (sel: string) => {
      const e = document.querySelector<HTMLElement>(sel);
      return e && !e.hidden && e.offsetParent ? e.getBoundingClientRect() : null;
    };
    const [toolbar, panel, legend] = [box(".toolbar"), box("#panel"), box(".legend")];
    const top = toolbar ? toolbar.bottom - r.top : 0;
    const floors = narrow ? [legend?.top, panel?.top].filter((v): v is number => v !== undefined).map((v) => v - r.top) : [];
    const bottom = Math.max(top, Math.min(r.height, ...floors));
    const right = !narrow && panel ? r.right - panel.left : 0;
    const p = m.unproject([(r.width - right) / 2, (top + bottom) / 2]);
    return { lat: p.lat as number, lng: p.lng as number, zoom: m.getZoom() as number, pitch: m.getPitch() as number };
  });
}

/** The view link `testId` points at the visible middle (within 2 px) at Google zoom ≈ MapLibre + 1. */
async function expectViewHref(page: Page, testId: string) {
  await expect
    .poll(async () => {
      const got = parse(await page.getByTestId(testId).getAttribute("href"));
      const want = await visibleMiddle(page);
      const tol = (2 * 360) / (512 * 2 ** want.zoom); // 2 px in degrees
      const ok = Math.abs(got.lat - want.lat) < tol && Math.abs(got.lng - want.lng) < tol;
      // Flat: exactly round(z + 1). Tilted: the farther ground is smaller, so one level less at most.
      const z = Math.round(want.zoom + 1);
      return ok && (want.pitch ? got.zoom === z || got.zoom === z - 1 : got.zoom === z);
    })
    .toBe(true);
}

async function expectNewTab(page: Page, testId: string) {
  const a = page.getByTestId(testId);
  await expect(a).toHaveAttribute("target", "_blank");
  await expect(a).toHaveAttribute("rel", "noopener noreferrer");
}

const DEVICES = [
  { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
] as const;

for (const device of DEVICES) {
  test.describe(device.name, () => {
    test.use(device.use);
    const phone = device.name === "phone";

    for (const lang of ["en", "pt"] as const) {
      test(`toolbar link opens the visible view (${lang})`, async ({ page }) => {
        await page.goto(`/?lang=${lang}#map=10/39.95/-7.45`);
        await waitForParishView(page);
        const link = page.getByTestId("gmaps-view");
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("aria-label", VIEW_NAME[lang]);
        await expect(link).toHaveAttribute("title", VIEW_NAME[lang]);
        await expectNewTab(page, "gmaps-view");
        await expectViewHref(page, "gmaps-view");
        expect(parse(await link.getAttribute("href")).zoom).toBe(11);
        if (phone) {
          const box = (await link.boundingBox())!;
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
      });

      test(`parish panel link follows the visible map, in 3D (${lang})`, async ({ page }) => {
        await page.goto(`/?lang=${lang}`);
        await waitForParishes(page);
        await searchAndPick(page, "Monsanto e Idanha", /Idanha-a-Nova/);
        await waitForParishView(page);
        const link = page.getByTestId("gmaps-view-link");
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeVisible();
        await expect(link).toContainText(LABEL[lang]);
        await expect(link).toHaveAttribute("title", VIEW_NAME[lang]);
        await expectNewTab(page, "gmaps-view-link");
        expect((await visibleMiddle(page)).pitch).toBeGreaterThan(0); // the 3D selection tilts
        await expectViewHref(page, "gmaps-view-link");
        // The toolbar link (under the sheet on phones) points at the same view.
        expect(await page.getByTestId("gmaps-view").getAttribute("href")).toBe(await link.getAttribute("href"));
        if (phone) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      });

      test(`land check link centres on the checked point at zoom 17 (${lang})`, async ({ page }) => {
        await page.goto(`/?lang=${lang}#chk=${CHECK}`);
        await waitForParishes(page);
        if (phone) await page.getByTestId("check-peek").click(); // the report opens as a one-row peek
        const link = page.getByTestId("gmaps-check-link");
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", CHECK_URL);
        await expect(link).toContainText(LABEL[lang]);
        await expectNewTab(page, "gmaps-check-link");
        parse(await link.getAttribute("href"));
        if (phone) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      });
    }

    test("concelho panel link follows the visible map", async ({ page }) => {
      await page.goto("/#c=0505");
      await waitForParishView(page);
      const link = page.getByTestId("gmaps-view-link");
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeVisible();
      await expectViewHref(page, "gmaps-view-link");
    });
  });
}
