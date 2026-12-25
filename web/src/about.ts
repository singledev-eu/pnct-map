/**
 * The About dialog (index.html #about), rendered in the active language: what the map shows, the
 * data sources with their full, linked attribution (the protected-area credits from
 * protected.meta.json), and the Idealista note. Re-rendered on a language switch.
 */
import { fill, rich } from "./i18n";
import { fakeDoorPrivacy } from "./fakedoor";
import { energySource } from "./energy";
import { futureSources } from "./future";
import { h } from "./panel";
import { HAZARD } from "./landcheck";
import { credits } from "./protected";
import { LEGAL_SOURCE, STATUS_CHECKED } from "./status";
import { SERVICES_META } from "./services";
import { formatDate, lang, t, te, tf, tk, tn, ui } from "./strings";

const IEFP_LIST = "https://www.iefp.pt/documents/10181/4287418/Territorios+PNCT_04-02-2026.pdf";
const CAOP = "https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop";
const CC_BY = "https://creativecommons.org/licenses/by/4.0/";
/** The privacy note's contact (the fake-door test's emails: questions and deletion requests). */
export const CONTACT_EMAIL = "contact@singledev.eu";

const link = (href: string, text: string) => h("a", { href, target: "_blank", rel: "noopener noreferrer" }, text);

export function renderAbout(dialog: HTMLDialogElement): void {
  const a = ui.about;
  const protectedCredits = h(
    "li",
    { id: "about-protected", "data-testid": "about-protected" },
    h("strong", {}, `${t.aboutHeading}:`),
    " ",
    ...credits().flatMap((c, i) => [i ? "; " : "", link(c.url, c.label), ` (${c.asOf}, `, c.licenceUrl ? link(c.licenceUrl, c.licence) : c.licence, ")"]),
    `. ${t.aboutBody}`,
  );
  dialog.replaceChildren(
    h(
      "form",
      { method: "dialog" },
      h("h2", { id: "about-title" }, a.title),
      h("p", {}, ...rich(a.intro)),
      h("p", {}, ...rich(a.unofficial)),
      h("h3", {}, a.sourcesHeading),
      h(
        "ul",
        {},
        h("li", {}, h("strong", {}, a.pnctLabel), " ", ...fill(a.pnct, { portaria: link(LEGAL_SOURCE.url, LEGAL_SOURCE[lang]), list: link(IEFP_LIST, a.listLink), date: formatDate(STATUS_CHECKED) })),
        h("li", {}, h("strong", {}, a.boundariesLabel), " ", ...fill(a.boundaries, { caop: link(CAOP, "CAOP 2025"), licence: link(CC_BY, "CC BY 4.0") })),
        h(
          "li",
          {},
          h("strong", {}, a.basemapLabel),
          " ",
          ...fill(a.basemap, {
            openfreemap: link("https://openfreemap.org", "OpenFreeMap"),
            openmaptiles: link("https://openmaptiles.org", "OpenMapTiles"),
            osm: link("https://www.openstreetmap.org/copyright", "OpenStreetMap"),
          }),
        ),
        protectedCredits,
        h(
          "li",
          { "data-testid": "about-hazard" },
          h("strong", {}, `${tk.legendHeading}:`),
          " ",
          link(HAZARD.url, `ICNF, ${HAZARD.title[lang]}`),
          ` (${formatDate(HAZARD.reference_date)}, `,
          link(HAZARD.licence_url, HAZARD.licence[lang]),
          `). ${tk.hazardNoteFull}`,
        ),
        h(
          "li",
          { "data-testid": "about-services" },
          h("strong", {}, `${tn.aboutLabel}:`),
          " ",
          ...tn.aboutBody.split(/(\{osm\}|\{sns\})/).map((part) =>
            part === "{osm}" ? link("https://www.openstreetmap.org/copyright", "OpenStreetMap") : part === "{sns}" ? link(SERVICES_META.sources.sns.url, tn.aboutSnsLink) : part,
          ),
        ),
        h("li", { "data-testid": "about-energy" }, h("strong", {}, `${te.heading}:`), " ", energySource()),
        h("li", { "data-testid": "about-future" }, h("strong", {}, `${tf.aboutLabel}:`), h("ul", {}, ...futureSources())),
      ),
      h("p", { class: "muted" }, a.notAffiliated),
      // The privacy note: the fake-door test's (fakedoor.ts links here), or the short one while the test is off.
      h(
        "section",
        { id: "about-privacy", "data-testid": "about-privacy" },
        h("h3", {}, a.privacyHeading),
        h("ul", {}, ...(fakeDoorPrivacy() ?? a.privacy).map((item) => h("li", {}, h("strong", {}, item.lead), " ", ...fill(item.body, { contact: h("a", { href: `mailto:${CONTACT_EMAIL}` }, CONTACT_EMAIL) })))),
      ),
      h("button", { type: "submit", class: "button" }, a.close),
    ),
  );
}
