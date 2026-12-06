/**
 * pnct-report: the paid parish report's Worker (Phase 0 skeleton; docs/reports/paid-report-phase0.md).
 *
 * It does three things and stores almost nothing:
 *   POST /api/checkout       {dicofre, lang} -> a hosted Stripe Checkout (test mode) for that parish
 *   POST /api/webhook        Stripe-signed checkout.session.completed -> order record (idempotent)
 *   GET  /api/order/:id      the success page asks for its order -> short-lived links (both languages)
 *   GET  /api/report/:token  checks the signed, expiring token -> streams the PDF from private R2
 *
 * The order record is {dicofre, lang, version, created} under the checkout session id: no name, no
 * email, no IP. KV deletes it after ORDER_RETENTION_DAYS. The provider (merchant of record) keeps the
 * payment and the buyer's invoice.
 */
import CODES from "./codes.json";
import { LANGS, type Env, type Lang } from "./env";
import { createCheckoutSession, verifyStripeSignature, type CheckoutSessionEvent } from "./stripe";
import { signToken, verifyToken } from "./token";

const VALID = new Set<string>(CODES as string[]);
const TOKEN_TTL_S = 15 * 60;
const ORDER_ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

export interface Order {
  dicofre: string;
  lang: Lang;
  version: string;
  created: string; // ISO timestamp of the webhook
}

export const isDicofre = (s: unknown): s is string => typeof s === "string" && VALID.has(s);
export const isLang = (s: unknown): s is Lang => typeof s === "string" && (LANGS as readonly string[]).includes(s);
export const reportKey = (version: string, lang: Lang, dicofre: string) => `reports/${version}/${lang}/${dicofre}.pdf`;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });

function cors(env: Env): Record<string, string> {
  return { "Access-Control-Allow-Origin": env.SITE_ORIGIN, Vary: "Origin" };
}

function liveKeyRefused(env: Env): boolean {
  return env.STRIPE_SECRET_KEY.startsWith("sk_live_") && env.ALLOW_LIVE !== "yes";
}

async function checkout(req: Request, env: Env, fetchImpl: typeof fetch): Promise<Response> {
  if (req.headers.get("Origin") !== env.SITE_ORIGIN) return json({ error: "origin" }, 403);
  if (liveKeyRefused(env)) return json({ error: "live mode is disabled in Phase 0" }, 503, cors(env));
  let body: { dicofre?: unknown; lang?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return json({ error: "body" }, 400, cors(env));
  }
  if (!isDicofre(body.dicofre)) return json({ error: "dicofre" }, 400, cors(env));
  if (!isLang(body.lang)) return json({ error: "lang" }, 400, cors(env));
  const session = await createCheckoutSession(env, { dicofre: body.dicofre, lang: body.lang }, fetchImpl);
  return json({ url: session.url }, 200, cors(env));
}

async function webhook(req: Request, env: Env, now: () => number): Promise<Response> {
  const payload = await req.text(); // the raw body: the signature covers these exact bytes
  const check = await verifyStripeSignature(payload, req.headers.get("Stripe-Signature"), env.STRIPE_WEBHOOK_SECRET, Math.floor(now() / 1000));
  if (!check.ok) return json({ error: `signature: ${check.reason}` }, 400);
  const event = JSON.parse(payload) as CheckoutSessionEvent;
  const paid = event.type === "checkout.session.async_payment_succeeded" || (event.type === "checkout.session.completed" && event.data.object.payment_status === "paid");
  if (!paid) return json({ received: true, recorded: false });

  const session = event.data.object;
  const { dicofre, lang, report_version } = session.metadata ?? {};
  if (!ORDER_ID.test(session.id) || !isDicofre(dicofre) || !isLang(lang)) return json({ error: "metadata" }, 422);
  const key = `order:${session.id}`;
  if (await env.ORDERS.get(key)) return json({ received: true, recorded: false, duplicate: true }); // idempotent
  const order: Order = { dicofre, lang, version: report_version || env.REPORT_VERSION, created: new Date(now()).toISOString() };
  await env.ORDERS.put(key, JSON.stringify(order), { expirationTtl: Number(env.ORDER_RETENTION_DAYS) * 86400 });
  return json({ received: true, recorded: true });
}

async function order(id: string, env: Env, now: () => number): Promise<Response> {
  if (!ORDER_ID.test(id)) return json({ error: "order" }, 400);
  const raw = await env.ORDERS.get(`order:${id}`);
  if (!raw) return json({ status: "pending" }, 404); // the webhook may not have arrived yet: the page retries
  const o = JSON.parse(raw) as Order;
  const ageDays = (now() - Date.parse(o.created)) / 86400000;
  if (ageDays > Number(env.DOWNLOAD_DAYS)) return json({ status: "expired" }, 410);
  const exp = Math.floor(now() / 1000) + TOKEN_TTL_S;
  const links = Object.fromEntries(
    await Promise.all(LANGS.map(async (l) => [l, `/api/report/${await signToken({ o: id, d: o.dicofre, l, v: o.version, exp }, env.TOKEN_SECRET)}`])),
  );
  return json({ status: "paid", dicofre: o.dicofre, lang: o.lang, links });
}

async function report(token: string, env: Env, now: () => number): Promise<Response> {
  const check = await verifyToken(token, env.TOKEN_SECRET, Math.floor(now() / 1000));
  if (!check.ok) return json({ error: `token: ${check.reason}` }, check.reason === "expired" ? 410 : 403);
  const { d, l, v } = check.payload;
  // The version bought, or the current one if that version was cleaned up after a regeneration.
  const obj = (await env.REPORTS.get(reportKey(v, l, d))) ?? (v !== env.REPORT_VERSION ? await env.REPORTS.get(reportKey(env.REPORT_VERSION, l, d)) : null);
  if (!obj) return json({ error: "not found" }, 404);
  return new Response(obj.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(obj.size),
      "Content-Disposition": `attachment; filename="pnct-report-${d}-${l}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      ETag: obj.httpEtag,
    },
  });
}

/** The router; `fetchImpl` and `now` are injectable for the tests. */
export async function handle(req: Request, env: Env, fetchImpl: typeof fetch = fetch, now: () => number = Date.now): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;
  if (req.method === "OPTIONS" && path === "/api/checkout") {
    return new Response(null, { status: 204, headers: { ...cors(env), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
  }
  if (req.method === "POST" && path === "/api/checkout") return checkout(req, env, fetchImpl);
  if (req.method === "POST" && path === "/api/webhook") return webhook(req, env, now);
  const m = path.match(/^\/api\/(order|report)\/([^/]+)$/);
  if (req.method === "GET" && m) return m[1] === "order" ? order(m[2], env, now) : report(m[2], env, now);
  return json({ error: "not found" }, 404);
}

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
};
