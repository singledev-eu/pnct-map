/**
 * Stripe: create a hosted Checkout Session (no card data ever reaches our site) and verify webhook
 * signatures. Phase 0 runs in test mode only (sk_test_ keys); see Env.ALLOW_LIVE.
 *
 * Signature scheme (https://docs.stripe.com/webhooks, "Verify events"): header
 * `Stripe-Signature: t=<unix>,v1=<hex>[,v1=...]`, v1 = hex HMAC-SHA256 of `${t}.${raw body}` keyed with
 * the endpoint's whsec_ secret; reject timestamps older than the tolerance (5 min, Stripe's default).
 *
 * The provider is isolated here: Polar (Standard Webhooks) or Paddle (Paddle-Signature) would replace
 * this module and keep index.ts as it is.
 */
import { hmacSha256, timingSafeEqual, toHex } from "./crypto";
import type { Env, Lang } from "./env";

export const STRIPE_API = "https://api.stripe.com/v1";
export const TOLERANCE_S = 300;

export interface CheckoutRequest {
  dicofre: string;
  lang: Lang;
}

export async function createCheckoutSession(env: Env, req: CheckoutRequest, fetchImpl: typeof fetch = fetch): Promise<{ id: string; url: string }> {
  const site = env.SITE_ORIGIN.replace(/\/$/, "");
  const form = new URLSearchParams({
    mode: "payment",
    "line_items[0][price]": env.STRIPE_PRICE_ID,
    "line_items[0][quantity]": "1",
    locale: req.lang === "pt" ? "pt" : "en",
    client_reference_id: `${req.dicofre}-${req.lang}`,
    "metadata[dicofre]": req.dicofre,
    "metadata[lang]": req.lang,
    "metadata[report_version]": env.REPORT_VERSION,
    // The success page reads the order with the session id Stripe substitutes here.
    success_url: `${site}/report/?order={CHECKOUT_SESSION_ID}&lang=${req.lang}`,
    cancel_url: `${site}/?lang=${req.lang}`,
  });
  const res = await fetchImpl(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  if (!res.ok) throw new Error(`Stripe checkout failed: HTTP ${res.status}`);
  const s = (await res.json()) as { id?: string; url?: string };
  if (!s.id || !s.url) throw new Error("Stripe checkout: no session id or url");
  return { id: s.id, url: s.url };
}

export type SignatureCheck = { ok: true } | { ok: false; reason: "header" | "timestamp" | "signature" };

export async function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  now = Math.floor(Date.now() / 1000),
  tolerance = TOLERANCE_S,
): Promise<SignatureCheck> {
  if (!header) return { ok: false, reason: "header" };
  let t: number | null = null;
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === "t" && /^\d+$/.test(v)) t = Number(v);
    else if (k === "v1" && /^[0-9a-f]{64}$/.test(v)) v1.push(v);
  }
  if (t === null || v1.length === 0) return { ok: false, reason: "header" };
  if (Math.abs(now - t) > tolerance) return { ok: false, reason: "timestamp" };
  const expected = new TextEncoder().encode(toHex(await hmacSha256(secret, `${t}.${payload}`)));
  const match = v1.some((sig) => timingSafeEqual(new TextEncoder().encode(sig), expected));
  return match ? { ok: true } : { ok: false, reason: "signature" };
}

/** The part of a checkout.session.* event the Worker reads. */
export interface CheckoutSessionEvent {
  id: string;
  type: string;
  data: { object: { id: string; object: string; payment_status?: string; metadata?: Record<string, string> } };
}
