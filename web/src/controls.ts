/**
 * The language and theme controls in the legend header (index.html #settings): a PT | EN segmented
 * toggle (two buttons, aria-pressed) and a theme button that cycles Auto → Light → Dark, its icon
 * and accessible name stating the current state ("Theme: Auto (system)"), and a "3D" toggle button
 * (aria-pressed; disabled under prefers-reduced-motion, drill.ts). The header stays visible
 * when the phone legend is collapsed, so both are one tap away without opening anything.
 * Last, "Open in Google Maps": a link (not a button) to the visible area in Google's satellite view
 * (gmaps.ts). main.ts keeps its href current (every `a[data-gmaps="view"]`), so a middle click or
 * "copy link" gets the view too.
 */
import { h } from "./panel";
import { LANGS, ui, type Lang } from "./strings";
import type { ThemePref } from "./theme";

const SVG = "http://www.w3.org/2000/svg";

/** 20×20 line icons in currentColor: Auto a half-filled circle, Light a sun, Dark a moon. */
const ICONS: Record<ThemePref, [string, Record<string, string>][]> = {
  auto: [
    ["circle", { cx: "10", cy: "10", r: "6.5", fill: "none" }],
    ["path", { d: "M10 3.5a6.5 6.5 0 0 0 0 13z", fill: "currentColor", stroke: "none" }],
  ],
  light: [
    ["circle", { cx: "10", cy: "10", r: "3.5", fill: "none" }],
    ["path", { d: "M10 1.75v2M10 16.25v2M1.75 10h2M16.25 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4", fill: "none" }],
  ],
  dark: [["path", { d: "M16 12.2A6.5 6.5 0 0 1 7.8 4a6.5 6.5 0 1 0 8.2 8.2z", fill: "none" }]],
};

/** A map pin with a small arrow out (the link opens another site), same line style. */
const GMAPS_ICON: [string, Record<string, string>][] = [
  ["path", { d: "M9 17.5s-5-4.6-5-8.6a5 5 0 0 1 8.6-3.5", fill: "none" }],
  ["path", { d: "M9 17.5s3.1-2.9 4.4-6", fill: "none" }],
  ["circle", { cx: "9", cy: "9", r: "1.8", fill: "none" }],
  ["path", { d: "M14 2.5h3.5V6M17.5 2.5l-4.2 4.2", fill: "none", "stroke-linejoin": "round" }],
];

function icon(pref: ThemePref | "gmaps"): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 20 20", width: "18", height: "18", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "aria-hidden": "true" })) svg.setAttribute(k, v);
  for (const [tag, attrs] of pref === "gmaps" ? GMAPS_ICON : ICONS[pref]) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}

export interface SettingsControls {
  /** Re-reads the language and theme state and the strings (after either changes). */
  render: () => void;
}

export function mountSettings(
  root: HTMLElement,
  state: { lang: () => Lang; theme: () => ThemePref; view3d: () => { on: boolean; reduced: boolean }; mapsUrl: () => string },
  on: { lang: (next: Lang) => void; cycleTheme: () => void; toggle3d: () => void },
): SettingsControls {
  const langButtons = LANGS.map((l) => {
    const b = h("button", { type: "button", class: "lang-option", lang: l, "data-lang": l, "data-testid": `lang-${l}` }, l.toUpperCase());
    b.addEventListener("click", () => {
      if (state.lang() !== l) on.lang(l);
    });
    return b;
  });
  const langGroup = h("div", { class: "lang-toggle", role: "group", "data-testid": "lang-toggle" }, ...langButtons);
  const themeButton = h("button", { type: "button", class: "theme-button", "data-testid": "theme-button" });
  themeButton.addEventListener("click", () => on.cycleTheme());
  const view3dButton = h("button", { type: "button", class: "view3d-button", "data-testid": "view3d-button" }, h("span", { class: "view3d-dot", "aria-hidden": "true" }), "3D");
  view3dButton.addEventListener("click", () => on.toggle3d());
  // Three concerns, three shapes (style.css): a segmented language choice, a round theme icon and a
  // pill-shaped 3D switch, with a divider between them.
  const divider = () => h("span", { class: "settings-divider", "aria-hidden": "true" });
  const mapsLink = h("a", { class: "gmaps-button", href: state.mapsUrl(), target: "_blank", rel: "noopener noreferrer", "data-gmaps": "view", "data-testid": "gmaps-view" }, icon("gmaps"));
  root.replaceChildren(langGroup, divider(), themeButton, divider(), view3dButton, divider(), mapsLink);

  const render = () => {
    langGroup.setAttribute("aria-label", ui.langLabel);
    for (const b of langButtons) {
      const l = b.dataset.lang as Lang;
      b.setAttribute("aria-pressed", String(l === state.lang()));
      b.setAttribute("aria-label", ui.langNames[l]);
      b.title = ui.langNames[l];
    }
    const pref = state.theme();
    themeButton.dataset.pref = pref;
    themeButton.setAttribute("aria-label", ui.theme[pref]);
    themeButton.title = ui.theme[pref];
    themeButton.replaceChildren(icon(pref));
    const { on: on3d, reduced } = state.view3d();
    const label = reduced ? ui.view3d.reduced : on3d ? ui.view3d.on : ui.view3d.off;
    view3dButton.setAttribute("aria-pressed", String(on3d && !reduced));
    view3dButton.disabled = reduced;
    view3dButton.setAttribute("aria-label", label);
    view3dButton.title = label;
    mapsLink.setAttribute("aria-label", ui.gmaps.view);
    mapsLink.title = ui.gmaps.view;
  };
  render();
  return { render };
}
