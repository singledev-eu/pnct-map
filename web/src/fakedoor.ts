/**
 * The fake-door test (docs/reports/fake-door.md): a "Get the full land report: €PRICE" button at the
 * foot of the land check, parish and concelho panels measures demand. Nothing is sold. Opening a panel
 * sends a fire-and-forget POST /api/view (once per panel per page view: the denominator); a click sends
 * a fire-and-forget POST /api/click and opens a dialog that says plainly that reports aren't available
 * yet and offers one email when they launch (POST /api/interest, explicit consent). The API is the
 * Pages Functions in functions/api/ (api/handlers.ts); the privacy note is in About (#about-privacy).
 *
 * Off by default (FAKE_DOOR in wrangler.toml, ../fakedoor-switch.ts): no button, no request, the short privacy
 * note in About, and none of the test's words or styles in the build (scripts/check_offer_absent.mjs).
 */
import { MAX_EMAIL, validEmail } from "../api/handlers";
import { h } from "./panel";
import { formatNumber, lang } from "./strings";
import { FAKE_DOOR_STRINGS } from "./strings.fakedoor";

/** Compiled in by vite.config.ts. Absent in Vitest, where the test is off as in a default build. */
declare const __FAKE_DOOR__: boolean | undefined;
export const FAKE_DOOR = typeof __FAKE_DOOR__ !== "undefined" && __FAKE_DOOR__;

/** The price shown on the button and recorded with each click and sign-up. */
export const PRICE_EUR = 19;
const words = () => FAKE_DOOR_STRINGS[lang];
/** About's privacy note while the test is on; null when it is off. */
export const fakeDoorPrivacy = () => (FAKE_DOOR ? words().privacy : null);
if (FAKE_DOOR) void import("./fakedoor.css");

export type ReportSource = "check" | "parish" | "concelho";

/** "€19" / "19 €". */
export const reportPrice = (): string => formatNumber(PRICE_EUR, 0, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

function post(path: "view" | "click" | "interest", body: Record<string, unknown>): Promise<Response> {
  return fetch(`/api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true, credentials: "omit" });
}

/** Fire and forget: never awaited, a failure is silent. */
function beacon(path: "view" | "click", source: ReportSource, code: string | null): void {
  try {
    post(path, { source, lang, price_eur: PRICE_EUR, parish_code: code }).catch(() => {});
  } catch {
    // no fetch: nothing to count
  }
}

/** Panels already counted in this page view ("parish:170810"): reopening one, or a re-render, isn't a new view. */
const viewed = new Set<string>();

/**
 * The panel's foot (a direct child of .panel, after the scrolling body): the button, shown at every
 * sheet snap on phones. `code`: the parish DICOFRE (land check, parish) or the concelho DICO.
 * Null when the test is off.
 */
export function reportBar(source: ReportSource, code: string | null): HTMLElement | null {
  if (!FAKE_DOOR) return null;
  const key = `${source}:${code ?? ""}`;
  if (!viewed.has(key)) {
    viewed.add(key);
    beacon("view", source, code);
  }
  const button = h("button", { type: "button", class: "button report-button", "data-testid": "report-button", "data-source": source }, words().button(reportPrice()));
  button.addEventListener("click", () => {
    beacon("click", source, code); // the dialog never waits for it
    openInterest(source, code, button);
  });
  return h("div", { class: "panel-cta", "data-testid": "panel-cta" }, button);
}

/** Typed but not sent: kept for the next open in this page view only (never stored). */
let draftEmail = "";

/** Tab and Shift+Tab cycle inside the dialog (showModal already makes the page inert). */
function trapFocus(dialog: HTMLDialogElement, e: KeyboardEvent): void {
  if (e.key !== "Tab") return;
  const items = [...dialog.querySelectorAll<HTMLElement>("button, input, a[href]")].filter(
    (el) => el.tabIndex >= 0 && !el.hasAttribute("disabled") && el.getClientRects().length > 0,
  );
  if (!items.length) return;
  const [first, last] = [items[0], items[items.length - 1]];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

function openInterest(source: ReportSource, code: string | null, opener: HTMLElement): void {
  let dialog = document.querySelector<HTMLDialogElement>("#interest")!;
  if (!dialog) {
    dialog = h("dialog", { id: "interest", class: "interest", "aria-labelledby": "interest-title", "data-testid": "interest-dialog" });
    document.body.append(dialog);
  }
  const f = words();

  const email = h("input", {
    type: "email",
    id: "interest-email",
    name: "email",
    autocomplete: "email",
    inputmode: "email",
    maxlength: String(MAX_EMAIL),
    "aria-describedby": "interest-error",
    "data-testid": "interest-email",
  });
  email.value = draftEmail;
  email.addEventListener("input", () => {
    draftEmail = email.value;
    email.removeAttribute("aria-invalid");
  });
  const consent = h("input", { type: "checkbox", id: "interest-consent", name: "consent", "aria-describedby": "interest-error", "data-testid": "interest-consent" });
  // Honeypot: off screen and out of the tab order; people leave it empty, form-filling bots don't.
  const website = h("input", { type: "text", id: "interest-website", name: "website", tabindex: "-1", autocomplete: "off" });
  const error = h("p", { id: "interest-error", class: "interest-error", role: "alert", "data-testid": "interest-error" });
  const submit = h("button", { type: "submit", class: "button report-button", "data-testid": "interest-submit" }, f.submit);
  const close = h("button", { type: "button", class: "button", "data-testid": "interest-close" }, f.close);
  close.addEventListener("click", () => dialog.close());
  const privacy = h("button", { type: "button", class: "link-button", "data-testid": "interest-privacy" }, f.privacyLink);
  privacy.addEventListener("click", () => {
    const about = document.querySelector<HTMLDialogElement>("#about")!;
    about.showModal(); // on top of this dialog, which keeps the typed email
    about.querySelector("#about-privacy")?.scrollIntoView({ block: "start" });
  });

  const form = h(
    "form",
    { class: "interest-form", novalidate: "" },
    h("label", { for: "interest-email", class: "interest-label" }, f.emailLabel),
    email,
    h("div", { class: "interest-consent" }, consent, h("label", { for: "interest-consent" }, f.consent)),
    h("p", { class: "interest-privacy" }, privacy),
    h("div", { class: "interest-hp", "aria-hidden": "true" }, h("label", { for: "interest-website" }, f.honeypotLabel), website),
    error,
    h("div", { class: "interest-actions" }, close, submit),
  );

  const show = (message: string, field: HTMLInputElement | null) => {
    error.textContent = message;
    if (field) {
      field.setAttribute("aria-invalid", "true");
      field.focus();
    }
  };
  let sent = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    error.textContent = "";
    const value = email.value.trim();
    if (!validEmail(value)) return show(f.errorEmail, email);
    if (!consent.checked) return show(f.errorConsent, consent);
    submit.disabled = true;
    submit.textContent = f.sending;
    try {
      const r = await post("interest", { email: value, source, lang, price_eur: PRICE_EUR, parish_code: code, consent: true, website: website.value });
      if (r.status === 204) {
        sent = true;
        draftEmail = "";
        const done = h("button", { type: "button", class: "button", "data-testid": "interest-done" }, f.close);
        done.addEventListener("click", () => dialog.close());
        dialog.replaceChildren(h("h2", { id: "interest-title" }, f.title), h("p", { class: "interest-success", role: "status", "data-testid": "interest-success" }, f.success), h("div", { class: "interest-actions" }, done));
        done.focus();
        return;
      }
      const reason = ((await r.json().catch(() => null)) as { error?: string } | null)?.error;
      if (reason === "email") show(f.errorEmail, email);
      else if (reason === "consent") show(f.errorConsent, consent);
      else show(f.errorNetwork, null);
    } catch {
      show(f.errorNetwork, null);
    } finally {
      if (!sent) {
        submit.disabled = false;
        submit.textContent = f.submit;
      }
    }
  });

  dialog.replaceChildren(h("h2", { id: "interest-title" }, f.title), h("p", {}, f.notYet), h("p", {}, f.contents), form);
  dialog.onkeydown = (e) => trapFocus(dialog, e);
  dialog.onclose = () => {
    if (opener.isConnected) opener.focus();
  };
  dialog.showModal();
  email.focus();
}
