// The fake-door test's switch (../fakedoor-switch.ts): off unless wrangler.toml says "1" for that target.
import { describe, expect, it } from "vitest";
import { fakeDoorOn, tomlFakeDoor } from "../fakedoor-switch";
import wrangler from "../wrangler.toml?raw";
import { reportBar } from "./fakedoor";

const toml = (production: string, preview: string) => `name = "x"\n# FAKE_DOOR = "1" in a comment\n[vars]\n${production}\n\n[[d1_databases]]\nbinding = "DB"\n\n[env.preview]\n\n[env.preview.vars]\n${preview}\n`;

describe("fake-door switch", () => {
  it("is off in the committed wrangler.toml, for production and preview", () => {
    expect(tomlFakeDoor(wrangler, "production")).toBe(false);
    expect(tomlFakeDoor(wrangler, "preview")).toBe(false);
  });
  it("reads each target from its own section", () => {
    const t = toml('FAKE_DOOR = "0"', 'FAKE_DOOR = "1"');
    expect([tomlFakeDoor(t, "production"), tomlFakeDoor(t, "preview")]).toEqual([false, true]);
  });
  it.each([
    ["missing", ""],
    ["not 0 or 1", 'FAKE_DOOR = "yes"'],
    ["twice", 'FAKE_DOOR = "0"\nFAKE_DOOR = "1"'],
  ])("refuses to build when it is %s", (_, line) => {
    expect(() => tomlFakeDoor(toml(line, 'FAKE_DOOR = "1"'), "production")).toThrow(/exactly once/);
  });
  it("lets the environment override it for e2e builds, with 0 or 1 only", () => {
    const t = toml('FAKE_DOOR = "0"', 'FAKE_DOOR = "0"');
    expect(fakeDoorOn(t, "production", "1")).toBe(true);
    expect(fakeDoorOn(t, "production", "")).toBe(false);
    expect(() => fakeDoorOn(t, "production", "true")).toThrow();
  });
  it("makes no button and sends nothing while it is off", () => {
    const calls: unknown[] = [];
    const before = globalThis.fetch;
    globalThis.fetch = ((...a: unknown[]) => (calls.push(a), Promise.resolve(new Response()))) as typeof fetch;
    try {
      expect(reportBar("parish", "170810")).toBeNull();
    } finally {
      globalThis.fetch = before;
    }
    expect(calls).toEqual([]);
  });
});
