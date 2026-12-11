// scripts/check_deploy_target.mjs (run before every deploy, and again after its build): refuses a
// deploy to pnct-map from a checkout with a DEPLOY_FORBIDDEN marker, from any origin other than
// singledev-eu/pnct-map, or when web/public/ or web/dist/ holds a directory listed as forbidden.
import { afterEach, describe, expect, it } from "vitest";

// Node's modules, typed here: the project has no @types/node (tests run in Vitest's node environment).
const mod = <T>(name: string) => import(/* @vite-ignore */ name) as Promise<T>;
type Run = { status: number | null; stdout: string; stderr: string };
const { spawnSync } = await mod<{ spawnSync: (cmd: string, args: string[], opts: { encoding: "utf8" }) => Run }>("node:child_process");
const { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } = await mod<{
  existsSync: (p: string) => boolean;
  mkdirSync: (p: string, o?: { recursive: boolean }) => void;
  mkdtempSync: (prefix: string) => string;
  rmSync: (p: string, o: { recursive: boolean; force?: boolean }) => void;
  writeFileSync: (p: string, data: string) => void;
}>("node:fs");
const { tmpdir } = await mod<{ tmpdir: () => string }>("node:os");
const { join } = await mod<{ join: (...parts: string[]) => string }>("node:path");
const { fileURLToPath } = await mod<{ fileURLToPath: (u: URL) => string }>("node:url");
const { execPath } = (globalThis as unknown as { process: { execPath: string } }).process;

const SCRIPT = fileURLToPath(new URL("../scripts/check_deploy_target.mjs", import.meta.url));
const REPO = fileURLToPath(new URL("../../", import.meta.url));
const run = (repo: string): Run => spawnSync(execPath, [SCRIPT, "--repo", repo], { encoding: "utf8" });
const git = (repo: string, ...args: string[]) => spawnSync("git", ["-C", repo, ...args], { encoding: "utf8" });

let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

/** A throwaway checkout: git repo with an origin, web/public and web/dist holding ordinary folders. */
function fixture(origin: string | null = "https://github.com/singledev-eu/pnct-map.git"): string {
  tmp = mkdtempSync(join(tmpdir(), "deploy-target-"));
  git(tmp, "init", "-q");
  if (origin) git(tmp, "remote", "add", "origin", origin);
  for (const d of ["web/public/alpha/tiles-1111", "web/public/icons", "web/dist/alpha/tiles-1111", "web/dist/assets"]) {
    mkdirSync(join(tmp, d), { recursive: true });
  }
  return tmp;
}
const forbid = (repo: string, ...prefixes: string[]) =>
  writeFileSync(join(repo, "web/deploy-forbidden-dirs.txt"), `# not for this project\n\n${prefixes.join("\n")}\n`);

describe("check_deploy_target", () => {
  it("passes for a clean checkout of singledev-eu/pnct-map (https and ssh origins)", () => {
    const repo = fixture();
    let r = run(repo);
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("deploy target: ok");
    git(repo, "remote", "set-url", "origin", "git@github.com:singledev-eu/pnct-map.git");
    r = run(repo);
    expect(r.status).toBe(0);
  });

  it("refuses a checkout with the DEPLOY_FORBIDDEN marker, whatever else is right", () => {
    const repo = fixture();
    writeFileSync(join(repo, "DEPLOY_FORBIDDEN"), "Not for the public site.\n");
    const r = run(repo);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("deploy target: REFUSED: 1 check failed");
    expect(r.stderr).toContain('marker: DEPLOY_FORBIDDEN is present at the repository root ("Not for the public site.")');
    expect(r.stderr).toContain("must not be deployed to the pnct-map Pages project");
  });

  it.each([
    ["another repository", "https://github.com/singledev-eu/other-repo.git"],
    ["a look-alike name", "https://github.com/singledev-eu/pnct-map-copy.git"],
    ["another owner", "git@github.com:someone/pnct-map.git"],
    ["another host", "https://example.com/singledev-eu/pnct-map.git"],
  ])("refuses an origin on %s", (_, origin) => {
    const r = run(fixture(origin));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`origin: the git remote "origin" is "${origin}", not github.com/singledev-eu/pnct-map`);
  });

  it("refuses a checkout without an origin remote, or outside git", () => {
    expect(run(fixture(null)).stderr).toContain('origin: the git remote "origin" is missing');
    rmSync(join(tmp, ".git"), { recursive: true });
    expect(run(tmp).status).toBe(1);
  });

  it("refuses a forbidden directory in web/public/ and in web/dist/ (Vite's copy), and lists each", () => {
    const repo = fixture();
    forbid(repo, "alpha/secret-", "/hidden");
    mkdirSync(join(repo, "web/public/alpha/secret-abcd"));
    mkdirSync(join(repo, "web/dist/alpha/secret-abcd"));
    mkdirSync(join(repo, "web/dist/hidden-1"));
    const r = run(repo);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("forbidden: 3 entries matching web/deploy-forbidden-dirs.txt");
    expect(r.stderr).toContain("    - web/public/alpha/secret-abcd");
    expect(r.stderr).toContain("    - web/dist/alpha/secret-abcd");
    expect(r.stderr).toContain("    - web/dist/hidden-1");
    expect(r.stderr).not.toContain("tiles-1111");
  });

  it("refuses a forbidden directory found only in web/dist/; a list with no match passes", () => {
    const repo = fixture();
    forbid(repo, "alpha/secret-");
    expect(run(repo).status).toBe(0);
    mkdirSync(join(repo, "web/dist/alpha/secret-abcd"));
    const r = run(repo);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("forbidden: 1 entry matching");
  });

  it("reports every failed check at once", () => {
    const repo = fixture("https://github.com/singledev-eu/other-repo.git");
    writeFileSync(join(repo, "DEPLOY_FORBIDDEN"), "");
    forbid(repo, "alpha/secret-");
    mkdirSync(join(repo, "web/public/alpha/secret-abcd"));
    const r = run(repo);
    expect(r.stderr).toContain("REFUSED: 3 checks failed");
    expect(r.stderr).toMatch(/- marker: .*\n {2}- origin: .*\n {2}- forbidden: /);
  });

  it("this checkout: passes here; refuses (marker, origin and forbidden list) in a checkout that carries the marker", () => {
    const r = run(REPO);
    if (!existsSync(join(REPO, "DEPLOY_FORBIDDEN"))) {
      expect(r.stderr).toBe("");
      expect(r.status).toBe(0);
    } else {
      expect(r.status).toBe(1);
      expect(r.stderr).toContain("- marker: ");
      expect(r.stderr).toContain("- origin: ");
    }
  });
});
