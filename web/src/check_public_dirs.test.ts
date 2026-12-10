// scripts/check_public_dirs.mjs (run before every deploy): every data directory under a top-level
// folder that a web/data/*.meta.json names must be referenced by a "dir" value.
import { afterEach, describe, expect, it } from "vitest";

// Node's modules, typed here: the project has no @types/node (tests run in Vitest's node environment).
const mod = <T>(name: string) => import(/* @vite-ignore */ name) as Promise<T>;
const { spawnSync } = await mod<{ spawnSync: (cmd: string, args: string[], opts: { encoding: "utf8" }) => { status: number | null; stdout: string; stderr: string } }>("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await mod<{
  mkdirSync: (p: string, o?: { recursive: boolean }) => void;
  mkdtempSync: (prefix: string) => string;
  rmSync: (p: string, o: { recursive: boolean; force?: boolean }) => void;
  writeFileSync: (p: string, data: string) => void;
}>("node:fs");
const { tmpdir } = await mod<{ tmpdir: () => string }>("node:os");
const { join } = await mod<{ join: (...parts: string[]) => string }>("node:path");
const { fileURLToPath } = await mod<{ fileURLToPath: (u: URL) => string }>("node:url");
const { execPath } = (globalThis as unknown as { process: { execPath: string } }).process;

const SCRIPT = fileURLToPath(new URL("../scripts/check_public_dirs.mjs", import.meta.url));
const run = (args: string[] = []) => spawnSync(execPath, [SCRIPT, ...args], { encoding: "utf8" });

let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

function fixture(): { pub: string; data: string } {
  tmp = mkdtempSync(join(tmpdir(), "public-dirs-"));
  const pub = join(tmp, "public");
  const data = join(tmp, "data");
  mkdirSync(data, { recursive: true });
  writeFileSync(join(data, "a.meta.json"), JSON.stringify({ x: { tiles: { dir: "alpha/tiles-1111" }, cells: { dir: "alpha/cells-2222" } } }));
  writeFileSync(join(data, "b.meta.json"), JSON.stringify({ grid: { dir: "beta/grid-3333" } }));
  writeFileSync(join(data, "c.meta.json"), JSON.stringify({ labels: ["no dirs here"] }));
  for (const d of ["alpha/tiles-1111", "alpha/cells-2222", "beta/grid-3333", "icons"]) mkdirSync(join(pub, d), { recursive: true });
  return { pub, data };
}

describe("check_public_dirs", () => {
  it("passes when every data directory is referenced (other public folders are not data roots)", () => {
    const { pub, data } = fixture();
    const r = run(["--public", pub, "--data", data]);
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("public data: ok (alpha/, beta/");
  });

  it("refuses an unreferenced data directory and lists it; passes again once it is removed", () => {
    const { pub, data } = fixture();
    mkdirSync(join(pub, "alpha", "dummy-unreferenced"));
    mkdirSync(join(pub, "beta", "grid-old"));
    const r = run(["--public", pub, "--data", data]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("refusing to deploy: 2 unreferenced data directories");
    expect(r.stderr).toContain("  - web/public/alpha/dummy-unreferenced");
    expect(r.stderr).toContain("  - web/public/beta/grid-old");
    rmSync(join(pub, "alpha", "dummy-unreferenced"), { recursive: true });
    rmSync(join(pub, "beta", "grid-old"), { recursive: true });
    expect(run(["--public", pub, "--data", data]).status).toBe(0);
  });

  it("passes on this checkout's real web/public and web/data", () => {
    const r = run();
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });
});
