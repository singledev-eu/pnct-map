// Fails a deploy when web/public/ holds a data directory that no meta file references. The data
// directories (gitignored, built by the pipeline) are named by "dir" values in web/data/*.meta.json,
// e.g. "landcheck/hazard-5fc08baa". Every directory directly under a top-level folder that a meta
// names (web/public/landcheck/, web/public/services/, …) must be one of them: anything else would be
// uploaded with the site (Vite copies web/public/ into dist/) although the app never uses it.
// Usage: node scripts/check_public_dirs.mjs [--public <dir>] [--data <dir>]  (defaults: web/public, web/data)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const publicDir = arg("--public", fileURLToPath(new URL("../public/", import.meta.url)));
const dataDir = arg("--data", fileURLToPath(new URL("../data/", import.meta.url)));

/** Every string value of a "dir" key, at any depth. */
function dirs(value, out = []) {
  if (Array.isArray(value)) value.forEach((v) => dirs(v, out));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (k === "dir" && typeof v === "string") out.push(v.replace(/^\/+|\/+$/g, ""));
      else dirs(v, out);
    }
  return out;
}

const referenced = new Set();
for (const name of readdirSync(dataDir).filter((n) => n.endsWith(".meta.json")).sort()) {
  for (const d of dirs(JSON.parse(readFileSync(join(dataDir, name), "utf8")))) referenced.add(d);
}
// Top-level folders that hold referenced data directories ("landcheck", "services", …).
const roots = [...new Set([...referenced].filter((d) => d.includes("/")).map((d) => d.split("/")[0]))].sort();

const unreferenced = [];
for (const root of roots) {
  const rootDir = join(publicDir, root);
  if (!existsSync(rootDir)) continue; // a missing referenced dir is check_landcheck.mjs's job
  for (const e of readdirSync(rootDir, { withFileTypes: true })) {
    if (e.isDirectory() && !referenced.has(`${root}/${e.name}`)) unreferenced.push(`${root}/${e.name}`);
  }
}

if (unreferenced.length) {
  const one = unreferenced.length === 1;
  const it = one ? "it" : "them";
  console.error(`public data: refusing to deploy: ${unreferenced.length} unreferenced data director${one ? "y" : "ies"} in web/public/ (no web/data/*.meta.json names ${it}, so the app doesn't use ${it}, but the deploy would upload ${it}):`);
  for (const d of unreferenced.sort()) console.error(`  - web/public/${d}`);
  console.error(`Remove ${it} or move ${it} out of web/public/, or rebuild the data so its meta file names ${it}.`);
  process.exit(1);
}
console.log(`public data: ok (${roots.map((r) => `${r}/`).join(", ")}: every directory is referenced by a meta file)`);
