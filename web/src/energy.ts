/**
 * "Mining and energy" in the parish panel: what DGEG's register has inside the parish (web/data/energy.json,
 * scripts/build_energy.py), loaded on first open: mining and prospecting areas, wind turbines, solar plants. A registered
 * area says nothing about whether anybody digs there, and quarries aren't in it: the note says so. The open state stays
 * while the viewer goes from parish to parish.
 */
import META from "../data/energy.meta.json";
import DATA_URL from "../data/energy.json?url";
import { h } from "./panel";
import { cachedJson } from "./protected";
import { formatDate, formatNumber, te } from "./strings";

export type AreaKind = "mining" | "prospecting";
export type AreaStatus = "granted" | "applied" | "publishing" | "reserved";

export interface EnergyData {
  /** kind, status, name, minerals (Portuguese, as registered) */
  areas: [AreaKind, AreaStatus, string, string[]][];
  parishes: Record<string, { m?: [area: number, hectares: number, percent: number][]; w?: [operating: number, licensed: number]; s?: [operating: number, hectares: number, licensed: number, licensedHectares: number] }>;
}

export const ENERGY_META = META;
/** How many mining areas are listed before "and N more". */
export const MAX_AREAS = 6;

/** The lines for a parish: areas largest first, then turbines and solar plants. */
export function energyLines(data: EnergyData, dicofre: string): { areas: { title: string; detail: string }[]; more: number; wind: string | null; solar: string | null } {
  const p = data.parishes[dicofre] ?? {};
  const areas = (p.m ?? []).map(([i, hectares, percent]) => {
    const [kind, status, name, minerals] = data.areas[i];
    const what = minerals.map((m) => te.minerals[m] ?? m).join(", ");
    return { title: `${te.kinds[kind]}: ${name}`, detail: [te.statuses[status], what, te.inParish(formatNumber(hectares), percent < 1 ? "<1" : String(percent))].filter(Boolean).join(" · ") };
  });
  const [windOn, windOff] = p.w ?? [0, 0];
  const [solarOn, onHa, solarOff, offHa] = p.s ?? [0, 0, 0, 0];
  const size = (ha: number) => (ha < 1 ? "<1" : formatNumber(ha));
  const joined = (parts: (string | false)[]) => parts.filter(Boolean).join("; ") || null;
  return {
    areas: areas.slice(0, MAX_AREAS),
    more: Math.max(0, areas.length - MAX_AREAS),
    wind: joined([windOn > 0 && te.turbines(windOn), windOff > 0 && te.turbinesLicensed(windOff)]),
    solar: joined([solarOn > 0 && te.plants(solarOn, size(onHa)), solarOff > 0 && te.plantsLicensed(solarOff, size(offHa))]),
  };
}

const link = (url: string, text: string, title = text) => h("a", { href: url, title, target: "_blank", rel: "noopener noreferrer" }, text);

/** The source with its date and licence, for the section and the About dialog. */
export function energySource(): HTMLElement {
  return h("span", {}, `${META.authors}: `, ...META.sources.flatMap((s, i) => [i ? ", " : "", link(s.url, te.sources[s.id], s.title)]), ` (${te.fetched(formatDate(META.fetched))}, `, link(META.licence_url, META.licence), `; ${te.processed})`);
}

function body(data: EnergyData, dicofre: string): HTMLElement {
  const { areas, more, wind, solar } = energyLines(data, dicofre);
  const row = (id: string, title: string, detail: string) => h("li", { "data-testid": `energy-${id}` }, h("strong", {}, title), h("span", { class: "stat-meta" }, detail));
  const rows = [
    ...areas.map((a) => row("area", a.title, a.detail)),
    ...(more ? [h("li", { class: "muted", "data-testid": "energy-more" }, te.more(more))] : []),
    ...(wind ? [row("wind", te.wind, wind)] : []),
    ...(solar ? [row("solar", te.solar, solar)] : []),
  ];
  return h(
    "div",
    { "data-testid": "energy-values" },
    rows.length ? h("ul", { class: "energy-list" }, ...rows) : h("p", { "data-testid": "energy-none" }, te.none),
    h("p", { class: "disclaimer", "data-testid": "energy-note" }, te.note),
    h("p", { class: "disclaimer" }, energySource()),
  );
}

let open = false;
const load = cachedJson<EnergyData>(DATA_URL);

/** The parish panel's collapsed section. */
export function energySection(dicofre: string): HTMLElement {
  const details = h("details", { class: "concelho-details", "data-testid": "energy" }, h("summary", {}, te.heading));
  let content: HTMLElement | null = null;
  const fill = () => {
    if (content) return;
    const box = h("div", { "aria-busy": "true" }, h("p", { class: "muted" }, te.loading));
    content = box;
    details.append(box);
    load()
      .then((data) => box.replaceChildren(body(data, dicofre)))
      .catch((err: unknown) => {
        console.error(err);
        box.replaceChildren(h("p", { class: "muted", "data-testid": "energy-error" }, te.loadError));
        // Closing and opening the section tries again; closed before the load failed, the next opening does.
        const reset = () => {
          box.remove();
          content = null;
        };
        if (details.open) details.addEventListener("toggle", reset, { once: true });
        else reset();
      })
      .finally(() => box.removeAttribute("aria-busy"));
  };
  details.addEventListener("toggle", () => {
    open = details.open;
    if (details.open) fill();
  });
  if (open) {
    details.open = true;
    fill();
  }
  return h("section", {}, details);
}
