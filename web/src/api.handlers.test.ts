// The fake-door API (api/handlers.ts, served by functions/api/*.ts): run against a local D1 in
// Miniflare (workerd), with the schema from migrations/. Not @cloudflare/vitest-pool-workers: it
// doesn't support this repo's Vitest 5 (see worker/README.md); the handlers use only Request/Response,
// so calling them from Node against Miniflare's D1 exercises the same SQL.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CONSENT_TEXT_VERSION, MAX_BODY, handleClick, handleInterest, handleView, type D1Like } from "../api/handlers";
import { onRequest as clickRoute } from "../functions/api/click";
import { onRequest as interestRoute } from "../functions/api/interest";
import { onRequest as viewRoute } from "../functions/api/view";
import { onRequest as otherRoute } from "../functions/api/[[path]]";

// Node's modules and Miniflare, typed here: the project has no @types/node.
const mod = <T>(name: string) => import(/* @vite-ignore */ name) as Promise<T>;
type Row = Record<string, unknown>;
interface D1 extends D1Like {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown>; all(): Promise<{ results: Row[] }> }; run(): Promise<unknown>; all(): Promise<{ results: Row[] }> };
}
const { Miniflare } = await mod<{ Miniflare: new (o: unknown) => { getD1Database(b: string): Promise<D1>; dispose(): Promise<void> } }>("miniflare");
const { readFileSync } = await mod<{ readFileSync: (p: URL, enc: "utf8") => string }>("node:fs");

let mf: InstanceType<typeof Miniflare>;
let db: D1;
const env = () => ({ DB: db, FAKE_DOOR: "1" });

beforeAll(async () => {
  mf = new Miniflare({
    workers: [
      {
        config: {
          name: "api-test",
          compatibilityDate: "2026-10-12",
          manifest: { mainModule: "index.js", modules: { "index.js": { type: "esm", contents: "export default { fetch() { return new Response('') } }" } } },
          env: { DB: { type: "d1", id: "api-test" } },
        },
      },
    ],
  });
  db = await mf.getD1Database("DB");
  const sql = ["0001_fake_door.sql", "0002_views.sql"]
    .map((name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"))
    .join(";\n")
    .replace(/--.*$/gm, "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of sql) await db.prepare(statement).run();
}, 60_000);
afterAll(() => mf?.dispose());
beforeEach(async () => {
  await db.prepare("DELETE FROM clicks").run();
  await db.prepare("DELETE FROM interest").run();
  await db.prepare("DELETE FROM views").run();
});

const rows = async (table: "clicks" | "interest" | "views") => (await db.prepare(`SELECT * FROM ${table} ORDER BY id`).all()).results;
const request = (path: string, method: string) => new Request(`https://pnct.example/api/${path}`, { method });
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://pnct.example/api/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const error = async (r: Response) => ((await r.json()) as { error: string }).error;

const INTEREST = { email: "Someone@Example.org ", source: "parish", lang: "pt", price_eur: 19, parish_code: "050505", consent: true, website: "" };
const CLICK = { source: "check", lang: "en", price_eur: 19, parish_code: "170810" };

describe("POST /api/click", () => {
  it("stores one click (parish_code optional) and answers 204 with no body", async () => {
    const r = await clickRoute({ request: post("click", CLICK), env: env() });
    expect(r.status).toBe(204);
    expect(await r.text()).toBe("");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("set-cookie")).toBeNull();
    expect((await handleClick(post("click", { source: "concelho", lang: "pt", price_eur: 19 }), env())).status).toBe(204);
    const stored = await rows("clicks");
    expect(stored.map(({ source, lang, price_eur, parish_code }) => ({ source, lang, price_eur, parish_code }))).toEqual([
      { source: "check", lang: "en", price_eur: 19, parish_code: "170810" },
      { source: "concelho", lang: "pt", price_eur: 19, parish_code: null },
    ]);
    expect(String(stored[0].ts)).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(Object.keys(stored[0]).sort()).toEqual(["id", "lang", "parish_code", "price_eur", "source", "ts"]);
  });

  it.each([
    ["source", { ...CLICK, source: "home" }],
    ["lang", { ...CLICK, lang: "es" }],
    ["price", { ...CLICK, price_eur: "19" }],
    ["price", { ...CLICK, price_eur: 19.5 }],
    ["parish", { ...CLICK, parish_code: "Lisboa" }],
  ])("refuses a bad %s (400) and stores nothing", async (field, body) => {
    const r = await handleClick(post("click", body), env());
    expect(r.status).toBe(400);
    expect(await error(r)).toBe(field);
    expect(await rows("clicks")).toEqual([]);
  });
});

describe("POST /api/view", () => {
  it("stores one view per request (the page dedupes), like a click, and answers 204", async () => {
    const r = await viewRoute({ request: post("view", { source: "parish", lang: "pt", price_eur: 19, parish_code: "170810" }), env: env() });
    expect(r.status).toBe(204);
    expect(await r.text()).toBe("");
    expect(r.headers.get("set-cookie")).toBeNull();
    expect((await handleView(post("view", { source: "concelho", lang: "en", price_eur: 19 }), env())).status).toBe(204);
    const stored = await rows("views");
    expect(stored.map(({ source, lang, price_eur, parish_code }) => ({ source, lang, price_eur, parish_code }))).toEqual([
      { source: "parish", lang: "pt", price_eur: 19, parish_code: "170810" },
      { source: "concelho", lang: "en", price_eur: 19, parish_code: null },
    ]);
    expect(Object.keys(stored[0]).sort()).toEqual(["id", "lang", "parish_code", "price_eur", "source", "ts"]);
    expect(await rows("clicks")).toEqual([]); // a view is not a click
  });

  it.each([
    ["source", { ...CLICK, source: "home" }],
    ["lang", { ...CLICK, lang: "es" }],
    ["price", { ...CLICK, price_eur: 0 }],
    ["parish", { ...CLICK, parish_code: "17081" }],
  ])("refuses a bad %s (400) and stores nothing", async (field, body) => {
    const r = await handleView(post("view", body), env());
    expect(r.status).toBe(400);
    expect(await error(r)).toBe(field);
    expect(await rows("views")).toEqual([]);
  });
});

describe("POST /api/interest", () => {
  it("stores a valid sign-up (email trimmed and lower-cased, the consent text version) and answers 204", async () => {
    const r = await interestRoute({ request: post("interest", INTEREST), env: env() });
    expect(r.status).toBe(204);
    expect(await r.text()).toBe("");
    const [row] = await rows("interest");
    expect(row).toMatchObject({ email: "someone@example.org", source: "parish", lang: "pt", price_eur: 19, parish_code: "050505", consent_text_version: CONSENT_TEXT_VERSION });
    expect(Object.keys(row).sort()).toEqual(["consent_text_version", "email", "id", "lang", "parish_code", "price_eur", "source", "ts"]);
  });

  it("a duplicate email gets the same 204, keeps one row and only updates ts", async () => {
    await handleInterest(post("interest", INTEREST), env());
    const [first] = await rows("interest");
    await new Promise((resolve) => setTimeout(resolve, 5));
    const again = await handleInterest(post("interest", { ...INTEREST, email: "SOMEONE@example.org", source: "check", lang: "en", parish_code: null }), env());
    expect(again.status).toBe(204);
    expect(await again.text()).toBe("");
    const all = await rows("interest");
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ ...first, ts: expect.any(String) });
    expect(String(all[0].ts) > String(first.ts)).toBe(true);
  });

  it("a repeat sign-up also stores the current consent text version (the text agreed to most recently)", async () => {
    await db
      .prepare("INSERT INTO interest (ts, email, source, lang, price_eur, parish_code, consent_text_version) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind("2026-01-01T00:00:00.000Z", "someone@example.org", "parish", "pt", 19, "050505", "2026-01-01")
      .run();
    expect((await handleInterest(post("interest", INTEREST), env())).status).toBe(204);
    const all = await rows("interest");
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ consent_text_version: CONSENT_TEXT_VERSION, source: "parish", lang: "pt" });
    expect(String(all[0].ts) > "2026-01-01T00:00:00.000Z").toBe(true);
  });

  it("a filled-in honeypot (website) gets a fake 204 and stores nothing", async () => {
    const r = await handleInterest(post("interest", { ...INTEREST, website: "https://spam.example" }), env());
    expect(r.status).toBe(204);
    expect(await rows("interest")).toEqual([]);
    // Even with an invalid rest: the bot learns nothing from the answer.
    expect((await handleInterest(post("interest", { website: "x" }), env())).status).toBe(204);
  });

  it.each([
    ["consent false", { ...INTEREST, consent: false }],
    ["consent missing", { ...INTEREST, consent: undefined }],
    ["consent as a string", { ...INTEREST, consent: "true" }],
  ])("refuses %s (400 consent)", async (_, body) => {
    const r = await handleInterest(post("interest", body), env());
    expect(r.status).toBe(400);
    expect(await error(r)).toBe("consent");
    expect(await rows("interest")).toEqual([]);
  });

  it.each([
    ["no @", "someone.example.org"],
    ["no domain dot", "someone@example"],
    ["a space", "some one@example.org"],
    ["empty", ""],
    ["not a string", 42],
    ["over 254 characters", `${"a".repeat(243)}@example.org`],
  ])("refuses a bad email: %s (400 email)", async (_, email) => {
    const r = await handleInterest(post("interest", { ...INTEREST, email }), env());
    expect(r.status).toBe(400);
    expect(await error(r)).toBe("email");
    expect(await rows("interest")).toEqual([]);
  });

  it("accepts an email of exactly 254 characters", async () => {
    const email = `${"a".repeat(242)}@example.org`;
    expect(email).toHaveLength(254);
    expect((await handleInterest(post("interest", { ...INTEREST, email }), env())).status).toBe(204);
  });

  it.each([
    ["source", { ...INTEREST, source: "footer" }],
    ["lang", { ...INTEREST, lang: "fr" }],
    ["parish", { ...INTEREST, parish_code: "12345" }],
  ])("refuses a bad %s (400)", async (field, body) => {
    const r = await handleInterest(post("interest", body), env());
    expect(r.status).toBe(400);
    expect(await error(r)).toBe(field);
  });
});

describe("all endpoints: methods, body limits and format", () => {
  it.each(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"])("%s on any /api/* path gets 405 with Allow: POST, never the site's HTML", async (method) => {
    const routes = [
      clickRoute({ request: request("click", method), env: env() }),
      viewRoute({ request: request("view", method), env: env() }),
      interestRoute({ request: request("interest", method), env: env() }),
      Promise.resolve(otherRoute({ request: request("anything/else", method) })),
    ];
    for (const r of await Promise.all(routes)) {
      expect(r.status).toBe(405);
      expect(r.headers.get("allow")).toBe("POST");
      expect(r.headers.get("content-type")).toBe("application/json");
    }
    expect(await rows("clicks")).toEqual([]);
  });

  it("POST to an unknown /api/* path gets 404", async () => {
    const r = otherRoute({ request: post("nothing", CLICK) });
    expect(r.status).toBe(404);
    expect(await error(r)).toBe("not_found");
  });

  it.each([
    ["click", handleClick],
    ["view", handleView],
    ["interest", handleInterest],
  ] as const)("%s: refuses a body over 2 KB (413), declared or not, and non-JSON (415/400)", async (path, handler) => {
    const big = JSON.stringify({ ...INTEREST, pad: "x".repeat(MAX_BODY) });
    let r = await handler(post(path, big), env());
    expect(r.status).toBe(413);
    expect(await error(r)).toBe("size");
    r = await handler(post(path, "{}", { "content-length": String(MAX_BODY + 1) }), env());
    expect(r.status).toBe(413);
    r = await handler(post(path, "email=a@b.pt", { "content-type": "application/x-www-form-urlencoded" }), env());
    expect(r.status).toBe(415);
    for (const body of ["{not json", "[1,2]", "null", '"text"']) {
      r = await handler(post(path, body), env());
      expect(r.status, body).toBe(400);
      expect(await error(r)).toBe("json");
    }
    expect(await rows("clicks")).toEqual([]);
    expect(await rows("views")).toEqual([]);
    expect(await rows("interest")).toEqual([]);
  });

  it("a database failure answers 500 and logs neither the email nor the body", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { DB: { prepare: () => ({ bind: () => ({ run: () => Promise.reject(new Error("D1 down: someone@example.org")) }) }) } };
    const r = await handleInterest(post("interest", INTEREST), broken);
    expect(r.status).toBe(500);
    expect(await error(r)).toBe("server");
    expect((await handleClick(post("click", CLICK), broken)).status).toBe(500);
    expect((await handleView(post("view", CLICK), broken)).status).toBe(500);
    expect(JSON.stringify(spy.mock.calls)).not.toMatch(/example\.org|someone/i);
    spy.mockRestore();
  });
});

describe("with the fake-door test switched off (FAKE_DOOR in wrangler.toml)", () => {
  it.each([["unset", undefined], ["0", "0"], ["empty", ""], ["true", "true"]])("%s: every endpoint answers like an unknown one and stores nothing", async (_, FAKE_DOOR) => {
    const off = { DB: db, FAKE_DOOR };
    for (const [route, path, body] of [[viewRoute, "view", CLICK], [clickRoute, "click", CLICK], [interestRoute, "interest", INTEREST]] as const) {
      const r = await route({ request: post(path, body), env: off });
      expect(r.status).toBe(404);
      expect(await error(r)).toBe("not_found");
    }
    for (const table of ["views", "clicks", "interest"] as const) expect(await rows(table)).toEqual([]);
  });
});
