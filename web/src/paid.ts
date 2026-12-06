/**
 * The paid parish report, Phase 0 (docs/reports/paid-report-phase0.md): a disabled preview of the
 * "Get the parish report" button in the parish panel, shown only with ?paid=1. Nothing is sold, no
 * request is made: the Worker (worker/) is not deployed and the button stays disabled.
 */
import { h } from "./panel";
import { ui } from "./strings";

/** True when the page was opened with ?paid=1 (the preview flag; any other value is off). */
export function paidPreview(search: string = window.location.search): boolean {
  return new URLSearchParams(search).get("paid") === "1";
}

/** The panel section: heading, the disabled button and the "not on sale" note. */
export function paidReportSection(dicofre: string): HTMLElement {
  return h(
    "section",
    { class: "paid-report", "data-testid": "paid-report", "data-dicofre": dicofre },
    h("h3", {}, ui.paidHeading),
    h("button", { type: "button", class: "button", disabled: "", "aria-disabled": "true" }, ui.paidButton),
    h("p", { class: "muted" }, ui.paidNote),
  );
}
