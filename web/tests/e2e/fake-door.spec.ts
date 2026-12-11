import type { Page } from "@playwright/test";
import { expect, test, trackErrors, waitForParishes } from "./helpers";

// The fake-door test (fakedoor.ts, docs/reports/fake-door.md): "Get the full land report: €19" at the
// foot of the land check, parish and concelho panels → a fire-and-forget POST /api/click → a dialog
// that says reports aren't available yet → an email with explicit consent → POST /api/interest.
//
// /api is intercepted here (page.route): the e2e server is `vite preview`, a static server without the
// Pages Functions runtime. The handlers themselves run against a local D1 in Vitest
// (src/api.handlers.test.ts); the deployed preview is checked by hand with a real submission.

const PEDROGAO = "39.92681,-8.15187"; // a land check inside mainland Portugal (Pedrógão Grande)
const BUTTON = { en: "Get the full land report: €19", pt: "Obter o relatório completo do terreno: 19 €" };
const TITLE = { en: "Full land reports aren’t available yet", pt: "Os relatórios completos do terreno ainda não estão disponíveis" };
const SUCCESS = { en: "Thanks, we’ll email you once.", pt: "Obrigado, vamos enviar-lhe um único e-mail." };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

type Calls = { view: Record<string, unknown>[]; click: Record<string, unknown>[]; interest: Record<string, unknown>[] };

/** Records the API bodies; /api/interest answers `interest` (default 204). */
async function mockApi(page: Page, interest: { status: number; body?: string } = { status: 204 }): Promise<Calls> {
  const calls: Calls = { view: [], click: [], interest: [] };
  await page.route("**/api/view", (route) => {
    calls.view.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await page.route("**/api/click", (route) => {
    calls.click.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await page.route("**/api/interest", (route) => {
    calls.interest.push(route.request().postDataJSON());
    return route.fulfill({ status: interest.status, contentType: "application/json", body: interest.body ?? "" });
  });
  return calls;
}

const PANELS = [
  { name: "land check", hash: `#chk=${PEDROGAO}`, source: "check", code: "101302" },
  { name: "parish", hash: "#f=170810", source: "parish", code: "170810" },
  { name: "concelho", hash: "#c=0505", source: "concelho", code: "0505" },
] as const;

async function openPanel(page: Page, lang: "en" | "pt", hash: string): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("pnct-map:intro", "dismissed"));
  await page.goto(`/?lang=${lang}${hash}`);
  await waitForParishes(page);
  await expect(page.getByTestId("panel")).toBeVisible();
}

for (const [device, use] of [
  ["phone 390×844", PHONE],
  ["desktop 1440×900", { viewport: { width: 1440, height: 900 } }],
] as const) {
  test.describe(device, () => {
    test.use(use);
    for (const lang of ["en", "pt"] as const) {
      for (const panel of PANELS) {
        test(`${lang.toUpperCase()}: ${panel.name} panel → button → dialog → submit → thanks`, async ({ page }) => {
          const errors = trackErrors(page);
          const calls = await mockApi(page);
          await openPanel(page, lang, panel.hash);
          const button = page.getByTestId("report-button");
          await expect(button).toBeVisible();
          await expect(button).toHaveText(BUTTON[lang]);
          await expect(button).toBeInViewport({ ratio: 1 });
          await expect.poll(() => calls.view.length).toBe(1);
          expect(calls.view[0]).toEqual({ source: panel.source, lang, price_eur: 19, parish_code: panel.code });

          await button.click();
          const dialog = page.getByTestId("interest-dialog");
          await expect(dialog).toBeVisible();
          await expect(dialog.getByRole("heading", { level: 2 })).toHaveText(TITLE[lang]);
          await expect.poll(() => calls.click.length).toBe(1);
          expect(calls.click[0]).toEqual({ source: panel.source, lang, price_eur: 19, parish_code: panel.code });

          // Labelled controls; the email has focus.
          const email = dialog.getByRole("textbox", { name: lang === "en" ? "Email" : "E-mail" });
          await expect(email).toBeFocused();
          const consent = dialog.getByRole("checkbox");
          await expect(consent).not.toBeChecked();
          await expect(consent).toHaveAccessibleName(lang === "en" ? /^Email me once when reports launch/ : /^Enviem-me um e-mail, uma única vez/);

          await email.fill("buyer@example.org");
          await consent.check();
          await dialog.getByTestId("interest-submit").click();
          await expect(dialog.getByTestId("interest-success")).toHaveText(SUCCESS[lang]);
          expect(calls.interest).toEqual([{ email: "buyer@example.org", source: panel.source, lang, price_eur: 19, parish_code: panel.code, consent: true, website: "" }]);
          await dialog.getByTestId("interest-done").click();
          await expect(dialog).toBeHidden();
          expect(errors).toEqual([]);
        });
      }
    }
  });
}

test.describe("dialog behaviour (desktop)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("a view is sent once per panel per page view: reopening a panel or switching language doesn't count again", async ({ page }) => {
    const errors = trackErrors(page);
    const calls = await mockApi(page);
    await openPanel(page, "en", "#f=170810");
    await expect.poll(() => calls.view.length).toBe(1);
    const go = async (hash: string, title: string) => {
      await page.evaluate((h) => (window.location.hash = h), hash);
      await expect(page.getByTestId("panel-title")).toHaveText(title);
    };
    await go("#c=1708", "Peso da Régua");
    await go("#f=170810", "Vilarinho dos Freires"); // reopened: not counted again
    await page.getByTestId("lang-pt").click(); // re-rendered in PT: not counted again
    await expect(page.getByTestId("report-button")).toHaveText(BUTTON.pt);
    await go(`#chk=${PEDROGAO}`, "Pedrógão Grande");
    await go("#c=1708", "Peso da Régua"); // reopened: not counted again
    await page.waitForTimeout(300); // give a wrong extra beacon the time to show up
    expect(calls.view).toEqual([
      { source: "parish", lang: "en", price_eur: 19, parish_code: "170810" },
      { source: "concelho", lang: "en", price_eur: 19, parish_code: "1708" },
      { source: "check", lang: "pt", price_eur: 19, parish_code: "101302" },
    ]);
    expect(calls.click).toEqual([]); // opening isn't clicking
    // A new page view counts again.
    await page.reload();
    await waitForParishes(page);
    await expect.poll(() => calls.view.length).toBe(4);
    expect(calls.view[3]).toMatchObject({ source: "concelho", parish_code: "1708" });
    expect(errors).toEqual([]);
  });

  test("Esc closes it and focus returns to the button; Tab stays inside", async ({ page }) => {
    await mockApi(page);
    await openPanel(page, "en", "#f=170810");
    const button = page.getByTestId("report-button");
    await button.click();
    const dialog = page.getByTestId("interest-dialog");
    await expect(dialog).toBeVisible();
    // Focus trap: from the last control (the submit button) Tab goes back to the email, and back.
    await dialog.getByTestId("interest-submit").focus();
    await page.keyboard.press("Tab");
    await expect(dialog.getByTestId("interest-email")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByTestId("interest-submit")).toBeFocused();
    // The honeypot is never reached by Tab and is out of sight.
    await expect(page.locator("#interest-website")).toHaveAttribute("tabindex", "-1");
    await expect(page.locator("#interest-website")).not.toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  });

  test("errors show in the dialog and keep the typed email", async ({ page }) => {
    const calls = await mockApi(page, { status: 400, body: JSON.stringify({ error: "email" }) });
    await openPanel(page, "en", "#f=170810");
    await page.getByTestId("report-button").click();
    const dialog = page.getByTestId("interest-dialog");
    const email = dialog.getByTestId("interest-email");
    const error = dialog.getByTestId("interest-error");

    await email.fill("not-an-email");
    await dialog.getByTestId("interest-submit").click();
    await expect(error).toHaveText("Enter a valid email address.");
    await expect(email).toHaveAttribute("aria-invalid", "true");

    await email.fill("buyer@example.org");
    await dialog.getByTestId("interest-submit").click();
    await expect(error).toHaveText("Tick the box so we can email you.");
    expect(calls.interest).toEqual([]); // nothing sent without consent

    await dialog.getByTestId("interest-consent").check();
    await dialog.getByTestId("interest-submit").click();
    await expect(error).toHaveText("Enter a valid email address."); // the server said "email"
    await expect(email).toHaveValue("buyer@example.org");
    expect(calls.interest).toHaveLength(1);
  });

  test("a server or network failure says so and keeps the email; the dialog opens even if /api/click fails", async ({ page }) => {
    await openPanel(page, "en", "#f=170810");
    await page.route("**/api/click", (route) => route.abort());
    await page.route("**/api/interest", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"server"}' }));
    await page.getByTestId("report-button").click();
    const dialog = page.getByTestId("interest-dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByTestId("interest-email").fill("buyer@example.org");
    await dialog.getByTestId("interest-consent").check();
    await dialog.getByTestId("interest-submit").click();
    await expect(dialog.getByTestId("interest-error")).toHaveText("That didn’t go through. Check your connection and try again.");
    await expect(dialog.getByTestId("interest-email")).toHaveValue("buyer@example.org");
    await expect(dialog.getByTestId("interest-submit")).toBeEnabled();
  });

  test("the privacy link opens the privacy note in About, over the dialog", async ({ page }) => {
    await mockApi(page);
    await openPanel(page, "en", "#f=170810");
    await page.getByTestId("report-button").click();
    await page.getByTestId("interest-email").fill("buyer@example.org");
    await page.getByTestId("interest-privacy").click();
    const privacy = page.getByTestId("about-privacy");
    await expect(privacy).toBeInViewport();
    await expect(privacy.getByRole("heading")).toHaveText("Privacy");
    await expect(privacy).toContainText("Mike Kostenko (singledev.eu)");
    await expect(privacy).toContainText("12 months at most");
    const contact = privacy.getByRole("link", { name: "contact@singledev.eu" });
    await expect(contact).toHaveCount(2); // who runs the site, and deletion
    await expect(contact.first()).toHaveAttribute("href", "mailto:contact@singledev.eu");
    await expect(privacy).toContainText("Opening a land check, parish or concelho panel");
    await expect(privacy).not.toContainText("TODO");
    await page.keyboard.press("Escape"); // closes About only
    await expect(page.getByTestId("interest-dialog")).toBeVisible();
    await expect(page.getByTestId("interest-email")).toHaveValue("buyer@example.org");
  });
});

test.describe("phone: the button at every sheet snap, the dialog within the safe areas", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const INSETS = { top: 59, bottom: 34, left: 0, right: 0 };

  test.beforeEach(async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: INSETS });
  });

  test("peek, half and full: the button is in the sheet, above the home indicator", async ({ page }) => {
    await mockApi(page);
    await openPanel(page, "pt", `#chk=${PEDROGAO}`);
    const panel = page.getByTestId("panel");
    const button = page.getByTestId("report-button");
    const h = await page.evaluate(() => window.innerHeight);
    for (const snap of ["peek", "half", "full"] as const) {
      if (snap === "half") await page.getByTestId("check-peek").tap();
      if (snap === "full") await page.getByTestId("sheet-handle").tap();
      await expect(panel).toHaveAttribute("data-sheet", snap);
      await expect(button).toBeInViewport({ ratio: 1 });
      const [b, p] = [await button.boundingBox(), await panel.boundingBox()];
      expect(b!.y, `${snap}: inside the sheet`).toBeGreaterThanOrEqual(p!.y);
      expect(b!.y + b!.height, `${snap}: above the home indicator`).toBeLessThanOrEqual(h - INSETS.bottom);
    }
  });

  test("the dialog stays within the safe areas and its email field is ≥ 16 px", async ({ page }) => {
    await mockApi(page);
    await openPanel(page, "pt", "#f=170810");
    await page.getByTestId("report-button").tap();
    const dialog = page.getByTestId("interest-dialog");
    await expect(dialog).toBeVisible();
    const h = await page.evaluate(() => window.innerHeight);
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(INSETS.top);
    expect(box.y + box.height).toBeLessThanOrEqual(h - INSETS.bottom);
    expect(await page.getByTestId("interest-email").evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    await expect(page.getByTestId("interest-submit")).toBeInViewport();
  });
});
