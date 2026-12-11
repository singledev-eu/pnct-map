// Refuses a deploy to the pnct-map Pages project from any checkout that isn't this public repository.
// Run by `deploy` and `deploy:preview` twice: first, before anything else, and again after
// `npm run build`, right before wrangler (so the freshly built dist/ is checked too).
//
// Three independent checks; any one failing refuses the deploy:
//   1. marker:    a file named DEPLOY_FORBIDDEN at the repository root. This repository never has one;
//                 a checkout that must never be deployed to pnct-map commits one.
//   2. origin:    `git remote get-url origin` must be github.com/singledev-eu/pnct-map.
//   3. forbidden: web/deploy-forbidden-dirs.txt (absent here) lists path prefixes, one per line
//                 (e.g. "folder/name-"), relative to web/public/. Refuses when web/public/ or web/dist/
//                 holds an entry matching one (Vite copies web/public/ into dist/).
//
// Usage: node scripts/check_deploy_target.mjs [--repo <dir>]   (default: this checkout)
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const MARKER = "DEPLOY_FORBIDDEN";
export const FORBIDDEN_LIST = "web/deploy-forbidden-dirs.txt";
const ORIGIN = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)singledev-eu\/pnct-map(?:\.git)?\/?$/;

/** Returns one message per failed check (empty: deployable). */
export function checkDeployTarget(repo) {
  const failures = [];

  if (existsSync(join(repo, MARKER))) {
    const why = readFileSync(join(repo, MARKER), "utf8").trim().split("\n")[0];
    failures.push(`marker: ${MARKER} is present at the repository root${why ? ` ("${why}")` : ""}`);
  }

  const git = spawnSync("git", ["-C", repo, "remote", "get-url", "origin"], { encoding: "utf8" });
  const origin = git.status === 0 ? git.stdout.trim() : "";
  if (!ORIGIN.test(origin)) {
    failures.push(`origin: the git remote "origin" is ${origin ? `"${origin}"` : "missing"}, not github.com/singledev-eu/pnct-map`);
  }

  const listFile = join(repo, FORBIDDEN_LIST);
  const prefixes = existsSync(listFile)
    ? readFileSync(listFile, "utf8").split("\n").map((l) => l.trim().replace(/^\/+/, "")).filter((l) => l && !l.startsWith("#"))
    : [];
  const found = [];
  for (const top of ["web/public", "web/dist"]) {
    for (const prefix of prefixes) {
      const cut = prefix.lastIndexOf("/");
      const parent = join(repo, top, prefix.slice(0, cut + 1));
      const start = prefix.slice(cut + 1);
      if (!existsSync(parent)) continue;
      for (const name of readdirSync(parent)) {
        if (name.startsWith(start)) found.push(`${top}/${prefix.slice(0, cut + 1)}${name}`);
      }
    }
  }
  if (found.length) {
    failures.push(`forbidden: ${found.length} entr${found.length === 1 ? "y" : "ies"} matching ${FORBIDDEN_LIST}:\n${found.sort().map((f) => `    - ${f}`).join("\n")}`);
  }

  return failures;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--repo");
  const repo = i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fileURLToPath(new URL("../../", import.meta.url));
  const failures = checkDeployTarget(repo);
  if (failures.length) {
    console.error(`deploy target: REFUSED: ${failures.length} check${failures.length === 1 ? "" : "s"} failed:`);
    for (const f of failures) console.error(`  - ${f}`);
    console.error("This repository must not be deployed to the pnct-map Pages project (pnct.singledev.eu or its preview). Nothing was built or uploaded by this step.");
    process.exit(1);
  }
  console.log("deploy target: ok (no marker, origin is singledev-eu/pnct-map, no forbidden directories)");
}
