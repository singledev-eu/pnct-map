// The fake-door test's results (docs/reports/fake-door.md), read from D1 with wrangler (your own
// `wrangler login`; nothing here holds a credential).
//
//   npm run interest:report                      counts: views (panel opens), clicks and emails by source,
//                                                language, price and day, with clicks/views, emails/views
//                                                and emails/clicks, and the totals
//   npm run interest:report -- --export          also writes the emails to a gitignored CSV,
//                                                .artifacts/interest/emails-YYYY-MM-DD.csv, and prints
//                                                only its path and the count
//   add --preview to either to read the preview database (pnct-interest-preview) instead
//
// It never prints an email: the counts queries don't select any, and the export goes to the file only.
// An email's day is its latest sign-up (a re-submit updates ts). Views started on 2026-12-11 (0002), so
// earlier days have clicks without views.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { d1, dbName } from "./d1.mjs";

const args = process.argv.slice(2);
const unknown = args.filter((a) => !["--preview", "--export"].includes(a));
if (unknown.length) {
  console.error(`interest:report: unknown option ${unknown.join(" ")} (use --preview, --export)`);
  process.exit(2);
}
const preview = args.includes("--preview");
const exportEmails = args.includes("--export");
const DB = dbName(preview);
const ARTIFACTS = fileURLToPath(new URL("../../.artifacts/interest/", import.meta.url));

if (exportEmails) {
  const [{ results: rows }] = d1("SELECT email, ts, source, lang, price_eur, parish_code, consent_text_version FROM interest ORDER BY ts", { preview });
  const cols = ["email", "ts", "source", "lang", "price_eur", "parish_code", "consent_text_version"];
  const cell = (v) => (v === null || v === undefined ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const csv = [cols.join(","), ...rows.map((row) => cols.map((c) => cell(row[c])).join(","))].join("\n") + "\n";
  mkdirSync(ARTIFACTS, { recursive: true });
  const path = `${ARTIFACTS}emails-${preview ? "preview-" : ""}${new Date().toISOString().slice(0, 10)}.csv`;
  writeFileSync(path, csv, { mode: 0o600 });
  chmodSync(path, 0o600);
  console.log(`wrote ${path} (${rows.length} email${rows.length === 1 ? "" : "s"}; gitignored, readable only by you)`);
  process.exit(0);
}

const by = (key) => `SELECT k, SUM(v) AS views, SUM(c) AS clicks, SUM(e) AS emails FROM (
  SELECT ${key} AS k, COUNT(*) AS v, 0 AS c, 0 AS e FROM views GROUP BY k
  UNION ALL SELECT ${key} AS k, 0 AS v, COUNT(*) AS c, 0 AS e FROM clicks GROUP BY k
  UNION ALL SELECT ${key} AS k, 0 AS v, 0 AS c, COUNT(*) AS e FROM interest GROUP BY k
) GROUP BY k ORDER BY k`;
const [totals, sources, langs, prices, days] = d1(
  [
    "SELECT (SELECT COUNT(*) FROM views) AS views, (SELECT COUNT(*) FROM clicks) AS clicks, (SELECT COUNT(*) FROM interest) AS emails",
    by("source"),
    by("lang"),
    by("price_eur"),
    by("substr(ts, 1, 10)"),
  ].join(";\n"),
  { preview },
).map((s) => s.results ?? []);

const rate = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : "—");
function table(title, label, rows) {
  console.log(`\n${title}`);
  if (!rows.length) return console.log("  (none yet)");
  const head = [label, "views", "clicks", "emails", "clicks/views", "emails/views", "emails/clicks"];
  const lines = [head, ...rows.map((r) => [String(r.k ?? "—"), String(r.views), String(r.clicks), String(r.emails), rate(r.clicks, r.views), rate(r.emails, r.views), rate(r.emails, r.clicks)])];
  const widths = head.map((_, i) => Math.max(...lines.map((l) => l[i].length)));
  for (const l of lines) console.log(`  ${l.map((v, i) => (i ? v.padStart(widths[i]) : v.padEnd(widths[i]))).join("   ")}`);
}

const t = totals[0] ?? { views: 0, clicks: 0, emails: 0 };
const n = (x, word) => `${x} ${word}${x === 1 ? "" : "s"}`;
console.log(`Fake-door results: ${DB} (${preview ? "preview: test data" : "production"}), counts only`);
table("By source", "source", sources);
table("By language", "lang", langs);
table("By price (EUR)", "price", prices);
table("By day (UTC)", "day", days);
console.log(`\nTotal: ${n(t.views, "view")}, ${n(t.clicks, "click")}, ${n(t.emails, "email")}; clicks/views ${rate(t.clicks, t.views)}, emails/views ${rate(t.emails, t.views)}, emails/clicks ${rate(t.emails, t.clicks)}`);
