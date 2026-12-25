/**
 * "The next 30 years" in the parish panel: a year slider over published projections (web/data/future.json,
 * scripts/build_future.py), loaded on first open. Climate is the parish's own (CHELSA, about 1 km cells): the median and
 * the range of five climate models, for the 30-year average the year falls in. Population is the NUTS 3 region's
 * (Eurostat): no official projection exists per parish, and the tile says so. The warning is always on top.
 * Year, scenario and open state stay while the viewer goes from parish to parish, so places can be compared.
 */
import META from "../data/future.meta.json";
import DATA_URL from "../data/future.json?url";
import { h } from "./panel";
import { cachedJson } from "./protected";
import { formatDate, formatNumber, tf } from "./strings";

export const FUTURE_META = META;
export const YEARS: readonly number[] = META.years;
export const SCENARIOS: readonly string[] = META.climate.scenarios;

export interface FutureData {
  parishes: Record<string, { ref: number[]; next: number[] }>;
  regions: Record<string, { name: string; pop: Record<string, number[]> }>;
  concelhos: Record<string, string>;
}

export interface ClimateValue {
  id: string;
  unit: string;
  digits: number;
  reference: number;
  median: number;
  min: number;
  max: number;
}

/** The 30-year period a slider year falls in: "2011-2040" or "2041-2070". */
export function periodOf(year: number): string {
  const p = META.climate.periods.find((x) => year >= Number(x.slice(0, 4)) && year <= Number(x.slice(5)));
  if (!p) throw new Error(`no climate period for ${year}`);
  return p;
}

/** The parish's climate values for a year and scenario; null when the parish isn't in the data. */
export function climateFor(data: FutureData, dicofre: string, year: number, scenario: string): ClimateValue[] | null {
  const row = data.parishes[dicofre];
  if (!row) return null;
  const { periods, scenarios, stats, variables } = META.climate;
  const p = periods.indexOf(periodOf(year));
  const s = scenarios.indexOf(scenario);
  if (s < 0) throw new Error(`unknown scenario ${scenario}`);
  return variables.map((v, i) => {
    const at = ((i * periods.length + p) * scenarios.length + s) * stats.length;
    const [median, min, max] = row.next.slice(at, at + stats.length).map((x) => x / v.scale);
    return { id: v.id, unit: v.unit, digits: Math.round(Math.log10(v.scale)), reference: row.ref[i] / v.scale, median, min, max };
  });
}

/** The region's baseline for a year, the span of Eurostat's six variants, and the baseline of the first year. */
export function populationFor(data: FutureData, dicofre: string, year: number) {
  const region = data.regions[data.concelhos[dicofre.slice(0, 4)]];
  const i = YEARS.indexOf(year);
  if (!region || i < 0) return null;
  const all = Object.values(region.pop).map((v) => v[i]);
  return { region: region.name, start: region.pop.BSL[0], baseline: region.pop.BSL[i], min: Math.min(...all), max: Math.max(...all) };
}

const load = cachedJson<FutureData>(DATA_URL);
const state = { open: false, year: 2055, scenario: "ssp370" };

const signed = (value: number, digits: number) => formatNumber(value, digits, { signDisplay: "exceptZero" }).replace("-", "−");
/** "+12%"; the change from `from` to `to`. */
const change = (to: number, from: number) => `${signed((to / from - 1) * 100, 0)}%`;
const years = (period: string) => period.replace("-", "–");

function tile(id: string, label: string, value: string, lines: string[]): HTMLElement {
  return h(
    "li",
    { class: "stat-tile future-tile", "data-testid": `future-${id}` },
    h("span", { class: "service-label" }, label),
    h("span", { class: "stat-value" }, value),
    ...lines.map((l) => h("span", { class: "stat-meta" }, l)),
  );
}

function climateTile(v: ClimateValue): HTMLElement {
  const n = (x: number) => formatNumber(x, v.digits);
  const delta = v.id === "rain" ? change(v.median, v.reference) : `${signed(v.median - v.reference, v.digits)} ${v.unit}`;
  return tile(v.id, tf.variables[v.id] ?? v.id, `${n(v.median)} ${v.unit}`, [
    tf.versus(delta, `${n(v.reference)} ${v.unit}`, years(META.climate.reference)),
    tf.modelRange(n(v.min), n(v.max), v.unit),
  ]);
}

function tiles(data: FutureData, dicofre: string): HTMLElement[] {
  const climate = climateFor(data, dicofre, state.year, state.scenario);
  const pop = populationFor(data, dicofre, state.year);
  const missing = (id: string, label: string) => tile(id, label, "—", [tf.notAvailable]);
  const popLines = pop
    ? [
        ...(state.year > YEARS[0] ? [tf.popVersus(change(pop.baseline, pop.start), formatNumber(pop.start), YEARS[0]), tf.popRange(formatNumber(pop.min), formatNumber(pop.max))] : [tf.popStart]),
        tf.popRegionOnly,
      ]
    : [];
  return [
    h("h4", {}, tf.climateHeading(years(periodOf(state.year)))),
    h("ul", { class: "stat-tiles service-tiles" }, ...(climate ? climate.map(climateTile) : [missing("climate", tf.climate)])),
    h("h4", {}, tf.populationHeading(state.year)),
    h("ul", { class: "stat-tiles service-tiles future-pop" }, pop ? tile("population", tf.popLabel(pop.region), formatNumber(pop.baseline), popLines) : missing("population", tf.population)),
  ];
}

const source = (s: { url: string; authors: string; title: string; licence_url: string }, licence: string, date: string) =>
  h(
    "li",
    {},
    h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, `${s.authors}: ${s.title}`),
    ` (${date}, `,
    h("a", { href: s.licence_url, target: "_blank", rel: "noopener noreferrer" }, licence),
    ")",
  );

/** The two sources with date and licence, for the section and the About dialog. */
export function futureSources(): HTMLElement[] {
  return [source(META.climate, META.climate.licence, tf.fetched(formatDate(META.climate.fetched))), source(META.population, tf.eurostatLicence, tf.updated(formatDate(META.population.updated)))];
}

function body(data: FutureData, dicofre: string): HTMLElement {
  const out = h("div", { class: "future-values", "data-testid": "future-values" });
  const yearText = h("output", { for: "future-year", class: "future-year", "data-testid": "future-year" });
  const slider = h("input", {
    type: "range",
    id: "future-year",
    min: String(YEARS[0]),
    max: String(YEARS[YEARS.length - 1]),
    step: String(YEARS[1] - YEARS[0]),
    "data-testid": "future-slider",
  });
  slider.value = String(state.year);
  const update = () => {
    yearText.textContent = String(state.year);
    out.replaceChildren(...tiles(data, dicofre));
  };
  slider.addEventListener("input", () => {
    state.year = Number(slider.value);
    update();
  });
  const select = h("select", { id: "future-scenario", "data-testid": "future-scenario" }, ...SCENARIOS.map((s) => h("option", { value: s }, tf.scenarios[s] ?? s)));
  select.value = state.scenario;
  select.addEventListener("change", () => {
    state.scenario = select.value;
    update();
  });
  update();
  return h(
    "div",
    {},
    h("div", { class: "future-controls" }, h("label", { for: "future-year" }, tf.year, " ", yearText), slider, h("label", { for: "future-scenario" }, tf.scenario), select),
    out,
    h("details", { class: "future-method" }, h("summary", {}, tf.methodHeading), h("ul", {}, ...tf.method.map((m) => h("li", {}, m)))),
    h("ul", { class: "disclaimer future-sources", "data-testid": "future-sources" }, ...futureSources()),
  );
}

/** The parish panel's collapsed section. */
export function futureSection(dicofre: string): HTMLElement {
  const details = h("details", { class: "concelho-details future", "data-testid": "future" }, h("summary", {}, tf.heading));
  let filled = false;
  const fill = () => {
    if (filled) return;
    filled = true;
    const content = h("div", { "aria-busy": "true" }, h("p", { class: "muted" }, tf.loading));
    details.append(h("div", { class: "future-warning", role: "note", "data-testid": "future-warning" }, h("strong", {}, tf.warningTitle), h("p", {}, tf.warning)), content);
    load()
      .then((data) => content.replaceChildren(body(data, dicofre)))
      .catch((err: unknown) => {
        console.error(err);
        content.replaceChildren(h("p", { class: "muted", "data-testid": "future-error" }, tf.loadError));
        filled = false;
        // Closing and opening the section tries again; closed before the load failed, the next opening does.
        const reset = () => details.replaceChildren(details.firstElementChild!);
        if (details.open) details.addEventListener("toggle", reset, { once: true });
        else reset();
      })
      .finally(() => content.removeAttribute("aria-busy"));
  };
  details.addEventListener("toggle", () => {
    state.open = details.open;
    if (details.open) fill();
  });
  if (state.open) {
    details.open = true;
    fill();
  }
  return h("section", {}, details);
}
