import { concelhoCard, concelhoDetails } from "./concelho";
import { contrast } from "./contrast";
import { checkUrl } from "./gmaps";
import type { Concelho, Parish } from "./data";
import { LAND_FILTERS, type Operation, type PropertyType, type SearchOptions } from "./idealista";
import { BLOCKED, formatPoint, HAZARD, hazardClass, type HazardResult } from "./landcheck";
import { getConcelhoLinks, getLinks, type PropertyLink } from "./links";
import { nearbyCheckSection, type NearbyContext, nearbySection } from "./nearby";
import { energySection } from "./energy";
import { futureSection } from "./future";
import { credits, loadProtection, panelAreas, type Protection, type ProtectionData } from "./protected";
import { attachSheet, setSheetState } from "./sheet";
import { type CheckServices, SERVICES_META } from "./services";
import { disputeOf } from "./status";
import { reportBar } from "./fakedoor";
import { formatDate, formatNumber, formatPct, lang, sheet, t, tk, tl, tn, ui } from "./strings";

type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) if (c) el.append(c);
  return el;
}

export interface PanelCallbacks {
  onClose: () => void;
  onSelectParish: (dicofre: string) => void;
  onSelectConcelho: (code: string) => void;
  onOptionsChange: (opts: SearchOptions) => void;
  /** The shortlist (shortlist.ts): whether `code` is starred, and toggling it. */
  isStarred?: (code: string) => boolean;
  onToggleStar?: (code: string) => void;
  /** Nearby services (nearby.ts): concelho names and "show on the map". Without it, the block is left out. */
  nearby?: NearbyContext;
  /** The layer stack (layerstack.ts) of a parish. Without it, the parish panel has no Layers button. */
  onLayers?: (dicofre: string, opener: HTMLElement) => void;
  /** "Open in Google Maps" for the visible map (main.ts). Without it, the parish and concelho panels have no such link. */
  viewMapsUrl?: () => string;
}

const OPERATIONS: Operation[] = ["comprar", "arrendar"];
const TYPES: PropertyType[] = ["terrenos", "casas", "predios"];

function coverage(c: Concelho): HTMLElement {
  let text: string;
  let kind: string;
  if (c.pnctCount === c.parishCount) {
    text = ui.coverageWhole(c.parishCount);
    kind = "whole";
  } else if (c.pnctCount === 0) {
    text = ui.coverageNone(c.name, c.parishCount);
    kind = "none";
  } else {
    text = ui.coveragePartial(c.name, c.pnctCount, c.parishCount);
    kind = "partial";
  }
  return h("p", { class: `coverage coverage-${kind}`, "data-testid": "pnct-count", "data-pnct": String(c.pnctCount) }, text);
}

function badge(pnct: boolean, disputed = false): HTMLElement {
  if (disputed) return h("span", { class: "badge badge-disputed", "data-testid": "pnct-status", "data-status": "disputed" }, ui.badgeDisputed);
  return h("span", { class: `badge ${pnct ? "badge-pnct" : "badge-other"}`, "data-testid": "pnct-status" }, pnct ? ui.badgePnct : ui.badgeOther);
}

/** A disputed parish: which source says what, with links to the sources (status.ts). */
export function disputedNote(dicofre: string): HTMLElement | null {
  const d = disputeOf(dicofre);
  if (!d) return null;
  return h(
    "section",
    { class: "disputed-note", "data-testid": "disputed-note" },
    h("p", {}, ui.disputedNote(ui.statusWord[d.legal], ui.statusWord[d.iefp])),
    h(
      "p",
      { class: "muted" },
      `${ui.disputedSources}: `,
      ...d.sources.flatMap((s, i) => [i ? " · " : "", h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, s[lang])]),
    ),
  );
}

/** Badge text and class of a parish for the tooltip and the land check: PNCT, not PNCT or disputed. */
export function parishStatus(p: Parish, texts: { pnctYes: string; pnctNo: string; pnctDisputed: string }): { text: string; cls: string } {
  if (p.disputed) return { text: texts.pnctDisputed, cls: "disputed" };
  return p.pnct ? { text: texts.pnctYes, cls: "pnct" } : { text: texts.pnctNo, cls: "other" };
}

function facts(rows: [string, string][]): HTMLElement {
  const dl = h("dl", { class: "facts" });
  for (const [k, v] of rows) dl.append(h("dt", {}, k), h("dd", {}, v));
  return dl;
}

function renderLinks(list: HTMLElement, links: PropertyLink[]): void {
  list.replaceChildren(
    ...links.map((l) =>
      h(
        "li",
        {},
        h("a", { href: l.url, target: "_blank", rel: "noopener noreferrer", class: "property-link", "data-testid": "property-link" }, l.label, h("span", { "aria-hidden": "true" }, " ↗")),
        l.description ? h("span", { class: "link-description" }, l.description) : null,
        l.note ? h("span", { class: "link-note", "data-testid": "link-note" }, l.note) : null,
      ),
    ),
  );
}

/**
 * "Open in Google Maps (satellite) ↗" (gmaps.ts), in a new tab. `view`: the visible map, its href kept
 * current by main.ts (data-gmaps="view"); otherwise a fixed point (the land check).
 */
function gmapsLink(href: string, kind: "view" | "check"): HTMLElement {
  const title = kind === "view" ? ui.gmaps.view : ui.gmaps.check;
  const a = h(
    "a",
    { href, target: "_blank", rel: "noopener noreferrer", class: "gmaps-link", title, "data-gmaps": kind, "data-testid": `gmaps-${kind}-link` },
    ui.gmaps.label,
    h("span", { "aria-hidden": "true" }, " ↗"),
    h("span", { class: "visually-hidden" }, ` ${ui.gmaps.note}`),
  );
  return h("p", { class: "gmaps-row" }, a);
}

const creditLink = (href: string, text: string) => h("a", { href, target: "_blank", rel: "noopener noreferrer" }, text);

/**
 * Credit line shown in the phone bottom sheet, which covers the map attribution while it is open.
 * Same credits and links as the map attribution and the About panel. Collapsed behind the header's
 * © (like MapLibre's compact attribution), so it doesn't take the sheet's space.
 */
/** The boundaries and basemap credits, with links: the sheet credit's start, and the layer stack's credit (layerstack.ts). */
export function basemapCredits(): (Node | string)[] {
  return [
    `${ui.sheetBoundaries} `,
    creditLink("https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop", "CAOP 2025"),
    " ©\u00a0DGT, CC\u00a0BY\u00a04.0 · ", // non-breaking spaces keep each "©" with its name when the line wraps
    creditLink("https://openfreemap.org/", "OpenFreeMap"),
    " · ©\u00a0",
    creditLink("https://www.openmaptiles.org/", "OpenMapTiles"),
    " · ©\u00a0",
    creditLink("https://www.openstreetmap.org/copyright", "OpenStreetMap"),
  ];
}

function sheetCredit(): HTMLElement {
  return h(
    "p",
    { id: "sheet-credit", class: "sheet-credit", "data-testid": "sheet-credit" },
    ...basemapCredits(),
    ` · ${t.creditLead} `,
    ...credits().flatMap((c, i) => [i ? " · " : "", creditLink(c.url, c.label.replace(/ /g, "\u00a0"))]),
    ` · ${tk.creditLead} `,
    creditLink(HAZARD.url, "©\u00a0ICNF"),
    " · ",
    creditLink(SERVICES_META.sources.sns.dados_url, tn.creditSns.replace(/ /g, "\u00a0")),
  );
}

/** "39.92681° N, 8.15187° W" for mainland-side points; the signed pair elsewhere. */
function coords(lat: number, lon: number): string {
  if (lat < 0 || lon > 0) return formatPoint(lat, lon);
  return tk.coords(formatNumber(lat, 5), formatNumber(-lon, 5));
}

/** The hazard class as a badge in ICNF's colour, with black or white text, whichever reads better. */
function hazardBody(result: HazardResult): Child[] {
  if (result.status === "error") return [h("p", { class: "muted", "data-testid": "check-hazard", "data-status": "error" }, tk.hazardError)];
  const cls = hazardClass(result.value);
  if (!cls) {
    return [
      h("p", {}, h("span", { class: "badge badge-other", "data-testid": "check-hazard", "data-status": "ok", "data-value": "0" }, tk.hazardNone)),
      h("p", { class: "muted" }, tk.hazardNoneNote),
    ];
  }
  const badge = h("span", { class: "badge hazard-badge", "data-testid": "check-hazard", "data-status": "ok", "data-value": String(cls.value) }, tk.hazardClass(cls[lang], cls.value));
  paintHazard(badge, cls.color);
  return [h("p", {}, badge)];
}

/** A hazard badge in ICNF's colour, with black or white ink, whichever contrasts more. */
function paintHazard(badge: HTMLElement, color: string): void {
  badge.style.setProperty("--hazard-bg", color);
  badge.style.setProperty("--hazard-ink", contrast(color, "#000000") >= contrast(color, "#ffffff") ? "#000000" : "#ffffff");
}

/** The hazard badge's short text in the peek and the announcement: "Hazard: Very high"; "—" for a failed load. */
const peekHazardText = (result: HazardResult): string => {
  if (result.status === "error") return "—";
  const cls = hazardClass(result.value);
  return tk.peekHazard(cls ? cls[lang] : tk.hazardNone);
};

/**
 * What screen readers hear once per check (main.ts announceCheck), the same facts as the peek row:
 * "PNCT: yes. Hazard: Very high. França"; outside the mainland, just that.
 */
export function checkSummary(p: Parish | null, hazard: HazardResult | null): string {
  if (!p || !hazard) return tk.outsideTitle;
  const hz = hazard.status === "error" ? tk.hazardError : peekHazardText(hazard);
  return `${parishStatus(p, ui).text}. ${hz.replace(/\.$/, "")}. ${p.freguesia}`;
}

/**
 * The land check's peek row (phone sheet, "peek" state; hidden elsewhere): the PNCT badge, the
 * hazard badge (its ICNF colour; "Checking…" until the cell arrives) and the place, as one button
 * that expands the sheet. Outside mainland Portugal: the place line only.
 */
function checkPeek(place: string, p: Parish | null, hazard: Promise<HazardResult> | null): HTMLButtonElement {
  const badges: Child[] = [];
  if (p !== null && hazard) {
    const s = parishStatus(p, ui);
    badges.push(h("span", { class: `badge badge-${s.cls}`, "data-testid": "peek-pnct" }, s.text));
    const slot = h("span", { class: "badge badge-other", "data-testid": "peek-hazard", "data-status": "loading" }, tk.checking);
    hazard.then((result) => {
      if (result.status === "error") {
        slot.textContent = "—";
        slot.title = tk.hazardError;
        slot.dataset.status = "error";
        return;
      }
      const cls = hazardClass(result.value);
      slot.dataset.status = "ok";
      slot.dataset.value = String(cls?.value ?? 0);
      slot.textContent = peekHazardText(result);
      if (!cls) return;
      slot.className = "badge hazard-badge";
      paintHazard(slot, cls.color);
    });
    badges.push(slot);
  }
  return h(
    "button",
    { type: "button", class: "check-peek", "data-testid": "check-peek" },
    ...badges,
    h("span", { class: "check-peek-place" }, place),
    h("span", { class: "visually-hidden" }, `. ${tk.peekExpand}`),
  );
}

/** "Under protection: X% (RNAP Y%, Natura Z%)" and the areas covering at least 0.5% (protection.json). */
function protectionBody(data: ProtectionData, p: Protection | undefined): Child[] {
  const share = (key: `${string}_pct`) => p?.[key] ?? 0;
  const summary = h(
    "p",
    { class: "protection-summary", "data-testid": "protection-summary", "data-any": String(share("any_pct")) },
    t.summary(
      formatPct(share("any_pct")),
      data.categories.map((c) => `${t.short[c] ?? c} ${formatPct(share(`${c}_pct`))}`),
    ),
  );
  for (const c of data.categories) summary.dataset[c] = String(share(`${c}_pct`));
  const areas = panelAreas((p?.areas ?? []).map((i) => data.areas[i]));
  return [
    summary,
    areas.length
      ? h(
          "ul",
          { class: "protection-areas", "aria-label": t.areasLabel, "data-testid": "protection-areas" },
          ...areas.map((a) => h("li", {}, a.name, h("span", { class: "muted" }, ` · ${a.type}`))),
        )
      : null,
  ];
}

/** Nature-protection section; the shares load on first use and fill in when they arrive. */
function protectionSection(level: "freguesias" | "concelhos", code: string): HTMLElement {
  const body = h("div", {}, h("p", { class: "muted" }, t.loading));
  const section = h("section", { class: "protection", "data-testid": "protection" }, h("h3", {}, t.panelHeading), body, h("p", { class: "disclaimer" }, t.disclaimer));
  loadProtection()
    .then((data) => {
      if (section.isConnected) body.replaceChildren(...protectionBody(data, data[level][code]?.protection).filter((c): c is Node => !!c));
    })
    .catch((err: unknown) => {
      if (!section.isConnected) return; // the panel moved on
      console.error(err);
      body.replaceChildren(h("p", { class: "muted" }, t.loadError));
    });
  return section;
}

export class Panel {
  private options: SearchOptions;
  /** Re-renders the current links list after a selector change. */
  private refreshLinks: (() => void) | null = null;
  private renderToken = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly cb: PanelCallbacks,
    options: SearchOptions,
  ) {
    this.options = options;
  }

  private starButton: HTMLButtonElement | null = null;
  private starred: string | null = null;

  /** Re-reads the starred state of the open feature (after a shortlist change). */
  refreshStar(): void {
    const b = this.starButton;
    if (!b || !this.starred) return;
    const on = this.cb.isStarred?.(this.starred) ?? false;
    b.textContent = on ? "★" : "☆";
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? ui.shortlist.unstar : ui.shortlist.star);
    b.title = on ? ui.shortlist.unstar : ui.shortlist.star;
  }

  /** The land check's one-row peek for the next open(): the phone sheet opens with only that row. */
  private pendingPeek: HTMLButtonElement | null = null;
  /** The panel's foot for the next open() (fakedoor.ts: the full land report button), or none. */
  private pendingCta: HTMLElement | null = null;

  /** `code`: the starrable parish/concelho, or null (the land check has no star). */
  private open(title: string, kicker: string, code: string | null, ...body: Child[]): void {
    const peek = this.pendingPeek;
    this.pendingPeek = null;
    const cta = this.pendingCta;
    this.pendingCta = null;
    const star = h("button", { type: "button", class: "panel-star", "data-testid": "panel-star" });
    star.addEventListener("click", () => {
      if (code) this.cb.onToggleStar?.(code);
      this.refreshStar();
    });
    this.starButton = code ? star : null;
    this.starred = code;
    const close = h("button", { class: "panel-close", type: "button", "aria-label": ui.closePanel, title: ui.closePanel }, "×");
    close.addEventListener("click", () => this.cb.onClose());
    // Phone sheet only (hidden on wide screens): the drag handle (sheet.ts) and the credits toggle.
    const handle = h("button", { type: "button", class: "sheet-handle", "data-testid": "sheet-handle" });
    const credits = h("button", { type: "button", class: "sheet-credit-toggle", "aria-label": sheet.credits, title: sheet.credits, "aria-controls": "sheet-credit", "aria-expanded": "false", "data-testid": "sheet-credit-toggle" }, "©");
    credits.addEventListener("click", () => {
      const open = credits.getAttribute("aria-expanded") !== "true";
      credits.setAttribute("aria-expanded", String(open));
      this.root.classList.toggle("sheet-credit-open", open);
    });
    const header = h("header", { class: "panel-header" }, h("div", {}, h("p", { class: "kicker" }, kicker), h("h2", { "data-testid": "panel-title" }, title)), h("div", { class: "panel-actions" }, ...(this.cb.onToggleStar && code ? [star] : []), credits, close));
    this.root.replaceChildren(handle, ...(peek ? [peek] : []), header, sheetCredit(), h("div", { class: "panel-body" }, ...body), ...(cta ? [cta] : []));
    delete this.root.dataset.check; // showCheck sets it after opening
    this.root.classList.remove("sheet-credit-open");
    // A new selection in an open sheet keeps its height; a sheet that was closed opens at half, or
    // as a peek for the land check (which then stays a peek until expanded).
    // A land check is announced by main.ts (one short line per check), so the panel isn't live then.
    this.root.setAttribute("aria-live", peek ? "off" : "polite");
    const current = this.root.hidden ? undefined : this.root.dataset.sheet;
    const expanded = current === "half" || current === "full" ? current : null;
    setSheetState(this.root, handle, peek ? (expanded ?? "peek") : current === "full" ? "full" : "half");
    attachSheet(this.root, handle, [handle, header, ...(peek ? [peek] : [])], () => this.cb.onClose(), peek);
    this.root.hidden = false;
    document.body.classList.add("panel-open");
    this.refreshStar();
  }

  /** Phones: a full sheet drops to half, so a place shown on the map (a nearby service) is visible. */
  revealMap(): void {
    const handle = this.root.querySelector<HTMLButtonElement>(".sheet-handle");
    if (handle && this.root.dataset.sheet === "full") setSheetState(this.root, handle, "half");
  }

  close(): void {
    this.refreshLinks = null;
    this.renderToken++;
    this.root.hidden = true;
    this.root.replaceChildren();
    delete this.root.dataset.check;
    document.body.classList.remove("panel-open");
  }

  private selector(): HTMLElement {
    const form = h("form", { class: "search-options", "aria-label": ui.searchOptions, "data-testid": "search-options" });
    form.addEventListener("submit", (e) => e.preventDefault());

    const radios = <T extends string>(name: string, legend: string, choices: T[], labels: Record<T, string>, current: T) =>
      h(
        "fieldset",
        { class: "segmented" },
        h("legend", { class: "visually-hidden" }, legend),
        ...choices.map((value) => {
          const input = h("input", { type: "radio", name, value });
          input.checked = value === current;
          return h("label", {}, input, h("span", {}, labels[value]));
        }),
      );

    const land = h(
      "fieldset",
      { class: "land-filters" },
      h("legend", {}, ui.landType),
      ...LAND_FILTERS.map((f) => {
        const input = h("input", { type: "checkbox", name: "land", value: f });
        input.checked = this.options.land.includes(f);
        return h("label", {}, input, h("span", {}, ui.land[f]));
      }),
    );
    land.hidden = this.options.type !== "terrenos";

    form.append(radios("op", ui.operation, OPERATIONS, ui.operations, this.options.op), radios("type", ui.propertyType, TYPES, ui.types, this.options.type), land);

    form.addEventListener("change", () => {
      const data = new FormData(form);
      this.options = {
        op: data.get("op") as Operation,
        type: data.get("type") as PropertyType,
        land: LAND_FILTERS.filter((f) => data.getAll("land").includes(f)),
      };
      land.hidden = this.options.type !== "terrenos";
      this.cb.onOptionsChange(this.options);
      this.refreshLinks?.();
    });
    return form;
  }

  private propertySection(load: (opts: SearchOptions) => Promise<PropertyLink[]> | PropertyLink[]): HTMLElement {
    const list = h("ul", { class: "links", "data-testid": "property-links" });
    const status = h("p", { class: "muted links-status" });
    const token = ++this.renderToken;
    this.refreshLinks = () => {
      const opts = this.options;
      status.textContent = ui.linksLoading;
      Promise.resolve(load(opts))
        .then((links) => {
          if (token !== this.renderToken) return; // the panel moved on
          renderLinks(list, links);
          status.textContent = links.length ? "" : ui.linksNone;
        })
        .catch((err: unknown) => {
          if (token !== this.renderToken) return;
          console.error(err);
          list.replaceChildren();
          status.textContent = ui.linksError;
        });
    };
    this.refreshLinks();
    return h(
      "section",
      { "data-testid": "property-search" },
      h("h3", {}, ui.propertySearch),
      this.selector(),
      list,
      status,
      h("p", { class: "disclaimer" }, ui.linksDisclaimer),
    );
  }

  showParish(p: Parish, c: Concelho): void {
    this.renderToken++;
    this.refreshLinks = null;
    const showConcelho = h("button", { type: "button", class: "link-button" }, ui.showConcelho(c.name));
    showConcelho.addEventListener("click", () => this.cb.onSelectConcelho(c.code));

    const property = p.pnct || p.disputed
      ? this.propertySection((opts) => getLinks(p, c, opts))
      : h(
          "section",
          { "data-testid": "property-search" },
          h("h3", {}, ui.propertySearch),
          h("p", { class: "muted" }, ui.notPnctParish),
        );

    let layers: HTMLElement | null = null;
    if (this.cb.onLayers) {
      const b = h("button", { type: "button", class: "button button-small layers-button", "aria-label": tl.buttonLabel, title: tl.buttonLabel, "data-testid": "layers-button" }, tl.button);
      b.addEventListener("click", () => this.cb.onLayers?.(p.dicofre, b));
      layers = h("p", { class: "layers-row" }, b);
    }

    this.pendingCta = reportBar("parish", p.dicofre);
    this.open(
      p.freguesia,
      ui.kickerParish,
      p.dicofre,
      badge(p.pnct, p.disputed),
      disputedNote(p.dicofre),
      layers,
      facts([
        [ui.factConcelho, p.concelho],
        [ui.factDistrito, p.distrito],
        [ui.factDicofre, p.dicofre],
      ]),
      this.cb.viewMapsUrl ? gmapsLink(this.cb.viewMapsUrl(), "view") : null,
      h("section", {}, h("h3", {}, ui.concelhoCoverage), coverage(c), showConcelho),
      concelhoDetails(c),
      this.cb.nearby ? nearbySection("parishes", p.dicofre, this.cb.nearby) : null,
      protectionSection("freguesias", p.dicofre),
      energySection(p.dicofre),
      futureSection(p.dicofre),
      property,
    );
  }

  showConcelho(c: Concelho): void {
    this.renderToken++;
    this.refreshLinks = null;
    const pnct = c.parishes.filter((p) => p.pnct);
    const parishButton = (p: Parish) => {
      const b = h("button", { type: "button", class: "link-button" }, p.freguesia);
      b.addEventListener("click", () => this.cb.onSelectParish(p.dicofre));
      return h("li", {}, b);
    };
    const list = h("ul", { class: "parish-list", "data-testid": "pnct-parish-list" }, ...pnct.map(parishButton));
    const whole = pnct.length === c.parishCount;

    let parishes: HTMLElement | null = null;
    if (whole) {
      parishes = h("details", { class: "all-parishes" }, h("summary", {}, ui.showAll), list);
    } else if (pnct.length) {
      parishes = h("section", {}, h("h3", {}, ui.pnctParishes), list);
    }

    this.pendingCta = reportBar("concelho", c.code);
    this.open(
      c.name,
      ui.kickerConcelho,
      c.code,
      badge(c.pnctCount > 0),
      facts([
        [ui.factDistrito, c.distrito],
        [ui.factParishes, String(c.parishCount)],
      ]),
      this.cb.viewMapsUrl ? gmapsLink(this.cb.viewMapsUrl(), "view") : null,
      h(
        "section",
        {},
        h("h3", {}, ui.pnctCoverage),
        coverage(c),
        c.disputedCount
          ? h("p", { class: "disputed-line", "data-testid": "concelho-disputed" }, ui.concelhoDisputed(c.parishes.filter((p) => p.disputed).map((p) => p.freguesia).join(", ")))
          : null,
        whole ? parishes : null,
      ),
      concelhoCard(c),
      this.cb.nearby ? nearbySection("concelhos", c.code, this.cb.nearby) : null,
      protectionSection("concelhos", c.code),
      whole ? null : parishes,
      whole ? this.propertySection((opts) => getConcelhoLinks(c, opts)) : null,
    );
  }

  /**
   * The land check report for a point (landcheck.ts): the parish and PNCT status at once, the hazard
   * class when `hazard` resolves. `p` and `c` are null outside mainland Portugal. `link` is the
   * shareable URL of this check.
   */
  showCheck(point: { lat: number; lon: number }, p: Parish | null, c: Concelho | null, hazard: Promise<HazardResult> | null, link: string, services: Promise<CheckServices> | null = null): void {
    this.renderToken++;
    this.refreshLinks = null;

    const field = h("input", { type: "text", readonly: "", class: "check-link", value: link, "aria-label": tk.linkLabel, "data-testid": "check-link" });
    const copy = h("button", { type: "button", class: "button button-small", "data-testid": "check-copy" }, tk.copyLink);
    const copyStatus = h("span", { class: "muted check-copy-status", role: "status" });
    copy.addEventListener("click", async () => {
      field.select();
      try {
        await navigator.clipboard.writeText(field.value);
        copyStatus.textContent = tk.copied;
      } catch {
        field.focus(); // the link is selected for a manual copy
        copyStatus.textContent = tk.copyManually;
      }
    });
    const share = h("div", { class: "check-share" }, field, copy, copyStatus);
    const where = h("p", { class: "muted check-coords", "data-testid": "check-coords" }, coords(point.lat, point.lon));
    const maps = gmapsLink(checkUrl(point.lat, point.lon), "check");

    const sources = h(
      "section",
      { class: "check-sources", "data-testid": "check-sources" },
      h("h3", {}, tk.sourcesHeading),
      h(
        "ul",
        {},
        p
          ? h(
              "li",
              {},
              creditLink(HAZARD.download_url, tk.sourceHazard(HAZARD.title[lang], formatDate(HAZARD.reference_date), formatDate(HAZARD.fetched))),
              " (",
              creditLink(HAZARD.licence_url, HAZARD.licence[lang]),
              ")",
            )
          : null,
        h("li", {}, tk.sourceParish),
      ),
      h("p", { class: "disclaimer check-disclaimer", "data-testid": "check-disclaimer" }, tk.disclaimer),
    );

    if (!p || !c || !hazard) {
      this.pendingPeek = checkPeek(tk.outsideTitle, null, null);
      this.open(tk.outsideTitle, tk.kicker, null, where, maps, h("p", { "data-testid": "check-outside" }, tk.outsideBody), share, sources);
      this.root.dataset.check = "outside";
      return;
    }

    const openParish = h("button", { type: "button", class: "link-button" }, tk.openParish);
    openParish.addEventListener("click", () => this.cb.onSelectParish(p.dicofre));
    const status = parishStatus(p, tk);
    const pnct = h(
      "section",
      { "data-testid": "check-pnct", "data-pnct": String(p.pnct) },
      h("h3", {}, tk.pnctHeading),
      h("p", {}, h("span", { class: `badge badge-${status.cls}` }, status.text)),
      disputedNote(p.dicofre),
      facts([
        [tk.factParish, p.freguesia],
        [ui.factConcelho, p.concelho],
        [ui.factDistrito, p.distrito],
      ]),
      openParish,
    );

    const hazardSlot = h("div", {}, h("p", { class: "muted" }, tk.checking));
    hazard.then((result) => {
      if (hazardSlot.isConnected) hazardSlot.replaceChildren(...hazardBody(result).filter((n): n is Node => !!n));
    });
    const hazardSection = h("section", { class: "check-hazard" }, h("h3", {}, tk.hazardHeading), hazardSlot, h("p", { class: "disclaimer" }, tk.hazardNote));

    const blocked = BLOCKED.map((id) => tk.blocked[id] ?? id);
    const notCovered = blocked.length ? h("p", { class: "muted check-not-covered", "data-testid": "check-not-covered" }, tk.notCovered(blocked.join("; "))) : null;

    const property = p.pnct || p.disputed
      ? this.propertySection((opts) => getLinks(p, c, opts))
      : h("section", { "data-testid": "property-search" }, h("h3", {}, ui.propertySearch), h("p", { class: "muted" }, ui.notPnctParish));

    this.pendingPeek = checkPeek(p.freguesia, p, hazard);
    this.pendingCta = reportBar("check", p.dicofre);
    const nearby = services && this.cb.nearby ? nearbyCheckSection(services, this.cb.nearby) : null;
    this.open(p.freguesia, tk.kicker, null, where, maps, share, pnct, hazardSection, nearby, notCovered, property, sources);
    this.root.dataset.check = "inside";
  }
}
