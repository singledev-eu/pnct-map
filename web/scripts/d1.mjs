// Shared by interest_report.mjs and interest_purge.mjs: run SQL on the fake-door D1 database with
// wrangler (your own `wrangler login`; nothing here holds a credential), and the pure SQL helpers
// (tested in src/interest_scripts.test.ts).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const dbName = (preview) => (preview ? "pnct-interest-preview" : "pnct-interest");

/**
 * Runs `sql` (one or more statements) on the remote database; returns each statement's
 * {results, meta}. On failure prints wrangler's stderr with every string in `redact` replaced, and
 * exits 1 (stdout, which can hold rows, is never printed).
 */
export function d1(sql, { preview = false, redact = [] } = {}) {
  const db = dbName(preview);
  const r = spawnSync(
    "npx",
    ["-y", "wrangler@4.149.0", "d1", "execute", db, "--remote", "--json", "--command", sql, ...(preview ? ["--env", "preview"] : [])],
    { cwd: fileURLToPath(new URL("../", import.meta.url)), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.status !== 0) {
    let message = r.stderr.trim();
    for (const s of redact) message = message.split(s).join("<redacted>");
    console.error(`wrangler d1 execute on ${db} failed (exit ${r.status}):\n${message}`);
    process.exit(1);
  }
  return JSON.parse(r.stdout.slice(r.stdout.indexOf("[")));
}

/** A SQL string literal: single quotes doubled. */
export const sqlString = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** The cutoff for "older than 12 months": the same instant one calendar year earlier, ISO UTC. */
export function cutoff12Months(now = new Date()) {
  const d = new Date(now.getTime());
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  return d.toISOString();
}

/** As the API stores it (trimmed, lower-cased), or null if it isn't an email's shape (api/handlers.ts validEmail). */
export function normaliseEmail(raw) {
  const email = String(raw ?? "").trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** The WHERE clause of a purge: by email (deletion on request) or by age (> 12 months). */
export const purgeWhere = ({ email = null, now = new Date() } = {}) => (email ? `email = ${sqlString(email)}` : `ts < ${sqlString(cutoff12Months(now))}`);
