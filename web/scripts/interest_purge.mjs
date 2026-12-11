// Deletes fake-door sign-ups (docs/reports/fake-door-followups.md). Never prints an email.
//
//   npm run interest:purge                              dry run: how many interest rows are older than 12 months
//   npm run interest:purge -- --apply                   deletes them (production)
//   npm run interest:purge -- --email <address>         dry run for one address (deletion on request): 0 or 1
//   npm run interest:purge -- --email <address> --apply deletes that address
//   add --preview to any of these for the preview database (pnct-interest-preview)
//
// "Older than 12 months" is by ts, the latest sign-up (a re-submit updates it). Clicks and views hold
// no personal data and are kept.
import { d1, dbName, normaliseEmail, purgeWhere } from "./d1.mjs";

const args = process.argv.slice(2);
const preview = args.includes("--preview");
const apply = args.includes("--apply");
const at = args.indexOf("--email");
const known = new Set(["--preview", "--apply", "--email"]);
const unknown = args.filter((a, i) => !known.has(a) && !(at >= 0 && i === at + 1));
if (unknown.length || (at >= 0 && !args[at + 1])) {
  console.error("usage: npm run interest:purge -- [--email <address>] [--apply] [--preview]");
  process.exit(2);
}
let email = null;
if (at >= 0) {
  email = normaliseEmail(args[at + 1]);
  if (!email) {
    console.error("interest:purge: that isn't an email address (nothing was read or deleted).");
    process.exit(2);
  }
}

const where = purgeWhere({ email });
const what = email ? "row(s) for that email address" : "row(s) older than 12 months";
const db = `${dbName(preview)}${preview ? " (preview)" : " (production)"}`;
const redact = email ? [email] : [];
if (!apply) {
  const [{ results }] = d1(`SELECT COUNT(*) AS n FROM interest WHERE ${where}`, { preview, redact });
  console.log(`dry run, ${db}: ${results[0].n} ${what} would be deleted. Add --apply to delete.`);
} else {
  const [{ meta }] = d1(`DELETE FROM interest WHERE ${where}`, { preview, redact });
  console.log(`${db}: deleted ${meta.changes} ${what}.`);
}
