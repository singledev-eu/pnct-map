/**
 * The fake-door test's API (docs/reports/fake-door.md, docs/reports/fake-door-followups.md), run by
 * the Pages Functions in functions/api/: POST /api/view (a panel opened), POST /api/click (the button)
 * and POST /api/interest (an email), same origin, JSON in, 204 out. Any other method gets 405.
 *
 * Nothing personal is stored beyond the email someone types and consents to: no cookies, user IDs,
 * IPs or user agents, and nothing is logged (an error logs only its kind, never the body or the email).
 * Kept free of Workers-only APIs (Request/Response only), so Vitest runs it in Node against a local
 * D1 (Miniflare).
 */

/** The parts of a D1 binding these handlers use. */
export interface D1Like {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
}
export interface Env {
  DB: D1Like;
  /** "1" while the fake-door test runs (wrangler.toml [vars]); anything else: the endpoints don't exist. */
  FAKE_DOOR?: string;
}

/** Bump when the consent sentence in strings.*.ts (fakeDoor.consent) changes. */
export const CONSENT_TEXT_VERSION = "2026-12-11";
export const SOURCES = ["check", "parish", "concelho"] as const;
export const LANGS = ["en", "pt"] as const;
export const MAX_BODY = 2048;
export const MAX_EMAIL = 254;

export type ApiError = "method" | "not_found" | "type" | "size" | "json" | "source" | "lang" | "price" | "parish" | "email" | "consent" | "server";

const HEADERS = { "cache-control": "no-store" };
const noContent = () => new Response(null, { status: 204, headers: HEADERS });
const fail = (status: number, error: ApiError, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error }), { status, headers: { ...HEADERS, "content-type": "application/json", ...extra } });

/**
 * The endpoints take POST only: anything else gets 405 (instead of falling through to the site's HTML).
 * With the test switched off they answer like any unknown endpoint, and nothing is read or stored.
 */
export function onlyPost(request: Request, env: Env, handler: () => Promise<Response>): Promise<Response> {
  if (env.FAKE_DOOR !== "1") return Promise.resolve(unknownEndpoint(request));
  return request.method === "POST" ? handler() : Promise.resolve(fail(405, "method", { allow: "POST" }));
}

/** /api/<anything else>: 405 for non-POST, 404 for POST. */
export const unknownEndpoint = (request: Request): Response => (request.method === "POST" ? fail(404, "not_found") : fail(405, "method", { allow: "POST" }));

/** The request's JSON object, or the error response: not JSON (415/400), over MAX_BODY bytes (413). */
async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return fail(415, "type");
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY) return fail(413, "size");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY) return fail(413, "size");
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // fall through
  }
  return fail(400, "json");
}

interface Common {
  source: (typeof SOURCES)[number];
  lang: (typeof LANGS)[number];
  price_eur: number;
  parish_code: string | null;
}

/** source, lang, price_eur and the optional parish_code (a 6-digit DICOFRE or 4-digit DICO). */
function common(body: Record<string, unknown>): Common | ApiError {
  const { source, lang, price_eur, parish_code } = body;
  if (!SOURCES.includes(source as Common["source"])) return "source";
  if (!LANGS.includes(lang as Common["lang"])) return "lang";
  if (typeof price_eur !== "number" || !Number.isInteger(price_eur) || price_eur < 1 || price_eur > 999) return "price";
  if (parish_code !== undefined && parish_code !== null && !(typeof parish_code === "string" && /^\d{4}(\d{2})?$/.test(parish_code))) return "parish";
  return { source: source as Common["source"], lang: lang as Common["lang"], price_eur, parish_code: (parish_code as string | null | undefined) ?? null };
}

/** A basic shape check (something@something.tld, no spaces), not deliverability. */
export const validEmail = (email: string) => email.length <= MAX_EMAIL && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const now = () => new Date().toISOString();

/** {source, lang, price_eur, parish_code?} → one row in `table`, 204. Nothing else is stored. */
async function handleCount(table: "clicks" | "views", request: Request, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const c = common(body);
  if (typeof c === "string") return fail(400, c);
  try {
    await env.DB.prepare(`INSERT INTO ${table} (ts, source, lang, price_eur, parish_code) VALUES (?, ?, ?, ?, ?)`)
      .bind(now(), c.source, c.lang, c.price_eur, c.parish_code)
      .run();
  } catch {
    console.error(`api/${table === "clicks" ? "click" : "view"}: insert failed`);
    return fail(500, "server");
  }
  return noContent();
}

/** POST /api/click: a click on "Get the full land report" → one row in clicks. */
export const handleClick = (request: Request, env: Env): Promise<Response> => handleCount("clicks", request, env);

/**
 * POST /api/view: a land check, parish or concelho panel opened with the button in view → one row in
 * views (the denominator). The page sends it once per panel per page view (fakedoor.ts).
 */
export const handleView = (request: Request, env: Env): Promise<Response> => handleCount("views", request, env);

/**
 * POST /api/interest: {email, source, lang, price_eur, parish_code?, consent: true, website: ""}.
 * "website" is a honeypot: filled in → 204 and nothing stored. An email already there gets a new ts
 * and the current consent_text_version (the text this person agreed to most recently), and the answer
 * is the same 204, so the API doesn't reveal who signed up.
 */
export async function handleInterest(request: Request, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (body instanceof Response) return body;
  if (typeof body.website === "string" ? body.website !== "" : body.website !== undefined) return noContent();
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!validEmail(email)) return fail(400, "email");
  if (body.consent !== true) return fail(400, "consent");
  const c = common(body);
  if (typeof c === "string") return fail(400, c);
  try {
    await env.DB.prepare(
      "INSERT INTO interest (ts, email, source, lang, price_eur, parish_code, consent_text_version) VALUES (?, ?, ?, ?, ?, ?, ?) " +
        "ON CONFLICT (email) DO UPDATE SET ts = excluded.ts, consent_text_version = excluded.consent_text_version",
    )
      .bind(now(), email, c.source, c.lang, c.price_eur, c.parish_code, CONSENT_TEXT_VERSION)
      .run();
  } catch {
    console.error("api/interest: insert failed");
    return fail(500, "server");
  }
  return noContent();
}
