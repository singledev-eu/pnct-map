// The fake-door test's results (docs/reports/fake-door.md), read from D1 with wrangler (your own
// `wrangler login`; nothing here holds a credential).
//
//   npm run interest:report                      counts: clicks and emails by source, language, price
//                                                and day, conversion (emails / clicks), totals
//   npm run interest:report -- --export          also writes the emails to a gitignored CSV,
//                                                .artifacts/interest/emails-YYYY-MM-DD.csv, and prints
//                                                only its path and the count
//   add --preview to either to read the preview database (pnct-interest-preview) instead
//
// It never prints an email: the counts queries don't select any, and the export goes to the file only.
// An email's day is its latest sign-up (a re-submit updates ts).
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const unknown = args.filter((a) => !["--preview", "--export"].includes(a));
if (unknown.length) {
  console.error(`interest:report: unknown option ${unknown.join(" ")} (use --preview, --export)`);
  process.exit(2);
}
const preview = args.includes("--preview");
const exportEmails = args.includes("--export");
const DB = preview ? "pnct-interest-preview" : "pnct-interest";
const WEB = fileURLToPath(new URL("../", import.meta.url));
const ARTIFACTS = fileURLToPath(new URL("../../.artifacts/interest/", import.meta.url));

/** Runs SQL (one or more statements) on the remote database; returns each statement's rows. */
function query(sql, { quietOnError = false } = {}) {
  const r = spawnSync(
    "npx",
    ["-y", "wrangler@4.149.0", "d1", "execute", DB, "--remote", "--json", "--command", sql, ...(preview ? ["--env", "preview"] : [])],
    { cwd: WEB, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.status !== 0) {
    console.error(`interest:report: wrangler d1 execute on ${DB} failed (exit ${r.status}).`);
    // stderr carries wrangler's message (never row data); stdout may hold rows, so it's printed only for counts.
    console.error(r.stderr.trim());
    if (!quietOnError) console.error(r.stdout.trim());
    process.exit(1);
  }
  const json = JSON.parse(r.stdout.slice(r.stdout.indexOf("[")));
  return json.map((statement) => statement.results ?? []);
}

if (exportEmails) {
  const [rows] = query("SELECT email, ts, source, lang, price_eur, parish_code, consent_text_version FROM interest ORDER BY ts", { quietOnError: true });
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

const by = (key) => `SELECT k, SUM(c) AS clicks, SUM(e) AS emails FROM (
  SELECT ${key} AS k, COUNT(*) AS c, 0 AS e FROM clicks GROUP BY k
  UNION ALL SELECT ${key} AS k, 0 AS c, COUNT(*) AS e FROM interest GROUP BY k
) GROUP BY k ORDER BY k`;
const [totals, sources, langs, prices, days] = query(
  [
    "SELECT (SELECT COUNT(*) FROM clicks) AS clicks, (SELECT COUNT(*) FROM interest) AS emails",
    by("source"),
    by("lang"),
    by("price_eur"),
    by("substr(ts, 1, 10)"),
  ].join(";\n"),
);

const rate = (e, c) => (c ? `${((100 * e) / c).toFixed(1)}%` : "—");
function table(title, label, rows) {
  console.log(`\n${title}`);
  if (!rows.length) return console.log("  (none yet)");
  const lines = [[label, "clicks", "emails", "emails/clicks"], ...rows.map((r) => [String(r.k ?? "—"), String(r.clicks), String(r.emails), rate(r.emails, r.clicks)])];
  const widths = lines[0].map((_, i) => Math.max(...lines.map((l) => l[i].length)));
  for (const l of lines) console.log(`  ${l.map((v, i) => (i ? v.padStart(widths[i]) : v.padEnd(widths[i]))).join("   ")}`);
}

const t = totals[0] ?? { clicks: 0, emails: 0 };
console.log(`Fake-door results: ${DB} (${preview ? "preview: test data" : "production"}), counts only`);
table("By source", "source", sources);
table("By language", "lang", langs);
table("By price (EUR)", "price", prices);
table("By day (UTC)", "day", days);
console.log(`\nTotal: ${t.clicks} click${t.clicks === 1 ? "" : "s"}, ${t.emails} email${t.emails === 1 ? "" : "s"}, conversion ${rate(t.emails, t.clicks)}`);
