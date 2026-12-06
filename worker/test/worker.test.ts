/**
 * The report Worker, end to end through `handle()` with in-memory R2/KV fakes and a mocked Stripe API.
 * Every secret is generated in the test (test/fakes.ts randomSecret); none is real.
 */
import { describe, expect, it, vi } from "vitest";
import { hmacSha256, toHex } from "../src/crypto";
import { handle, reportKey } from "../src/index";
import { verifyStripeSignature } from "../src/stripe";
import { signToken, verifyToken } from "../src/token";
import { makeEnv, randomSecret } from "./fakes";
import EVENT from "./fixtures/checkout.session.completed.json";

// The signed body: the fixture as Stripe would send it (the signature covers these exact bytes).
const FIXTURE = JSON.stringify(EVENT, null, 2);
const SESSION = "cs_test_fixtureSession0000000000000001";
const NOW = Date.UTC(2026, 11, 6, 12, 0, 0);
const now = () => NOW;
const T = Math.floor(NOW / 1000);

async function stripeHeader(payload: string, secret: string, t = T): Promise<string> {
  return `t=${t},v1=${toHex(await hmacSha256(secret, `${t}.${payload}`))}`;
}

async function postWebhook(env: ReturnType<typeof makeEnv>, payload: string, header?: string) {
  const req = new Request("https://pnct.singledev.eu/api/webhook", {
    method: "POST",
    headers: { "Stripe-Signature": header ?? (await stripeHeader(payload, env.STRIPE_WEBHOOK_SECRET)) },
    body: payload,
  });
  return handle(req, env, fetch, now);
}

describe("POST /api/checkout", () => {
  const post = (env: ReturnType<typeof makeEnv>, body: unknown, origin = "https://pnct.singledev.eu", fetchImpl?: typeof fetch) =>
    handle(new Request("https://pnct.singledev.eu/api/checkout", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) }), env, fetchImpl, now);

  it("creates a test checkout with the parish and language in the metadata", async () => {
    const env = makeEnv();
    const stripe = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ id: SESSION, url: "https://checkout.stripe.com/c/pay/cs_test_x" }), { status: 200 }),
    );
    const res = await post(env, { dicofre: "0302FA", lang: "pt" }, undefined, stripe as unknown as typeof fetch);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test_x" });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://pnct.singledev.eu");
    const [url, init] = stripe.mock.calls[0];
    expect(url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect((init!.headers as Record<string, string>).Authorization).toBe(`Bearer ${env.STRIPE_SECRET_KEY}`);
    const form = new URLSearchParams(init!.body as string);
    expect(form.get("mode")).toBe("payment");
    expect(form.get("line_items[0][price]")).toBe("price_test_fixture");
    expect(form.get("metadata[dicofre]")).toBe("0302FA");
    expect(form.get("metadata[lang]")).toBe("pt");
    expect(form.get("metadata[report_version]")).toBe("0.1.0");
    expect(form.get("success_url")).toBe("https://pnct.singledev.eu/report/?order={CHECKOUT_SESSION_ID}&lang=pt");
    // Nothing about the buyer is sent or asked for: the hosted checkout collects it.
    expect([...form.keys()].some((k) => /email|name|address/.test(k))).toBe(false);
  });

  it.each([
    [{ dicofre: "999999", lang: "en" }, "dicofre"],
    [{ dicofre: "0505200", lang: "en" }, "dicofre"],
    [{ dicofre: "050520", lang: "es" }, "lang"],
    [{ lang: "en" }, "dicofre"],
  ])("rejects %j", async (body, error) => {
    const stripe = vi.fn();
    const res = await post(makeEnv(), body, undefined, stripe as unknown as typeof fetch);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
    expect(stripe).not.toHaveBeenCalled();
  });

  it("refuses other origins", async () => {
    const res = await post(makeEnv(), { dicofre: "050520", lang: "en" }, "https://evil.example");
    expect(res.status).toBe(403);
  });

  it("refuses a live key in Phase 0", async () => {
    const stripe = vi.fn();
    const res = await post(makeEnv({ STRIPE_SECRET_KEY: randomSecret("sk_live_") }), { dicofre: "050520", lang: "en" }, undefined, stripe as unknown as typeof fetch);
    expect(res.status).toBe(503);
    expect(stripe).not.toHaveBeenCalled();
  });
});

describe("POST /api/webhook", () => {
  it("records a paid order, with nothing but parish, language, version and time", async () => {
    const env = makeEnv();
    const res = await postWebhook(env, FIXTURE);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true, recorded: true });
    const rec = env.ORDERS.store.get(`order:${SESSION}`)!;
    expect(JSON.parse(rec.value)).toEqual({ dicofre: "050520", lang: "pt", version: "0.1.0", created: "2026-12-06T12:00:00.000Z" });
    expect(rec.ttl).toBe(90 * 86400);
  });

  it("is idempotent on the order id (Stripe retries)", async () => {
    const env = makeEnv();
    await postWebhook(env, FIXTURE);
    const again = await postWebhook(env, FIXTURE);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ received: true, recorded: false, duplicate: true });
    expect(env.ORDERS.puts).toBe(1);
  });

  it("rejects a wrong signature, a wrong secret and a stale timestamp", async () => {
    const env = makeEnv();
    expect((await postWebhook(env, FIXTURE, await stripeHeader(FIXTURE, randomSecret("whsec_")))).status).toBe(400);
    expect((await postWebhook(env, FIXTURE.replace('"050520"', '"110656"'), await stripeHeader(FIXTURE, env.STRIPE_WEBHOOK_SECRET))).status).toBe(400);
    expect((await postWebhook(env, FIXTURE, await stripeHeader(FIXTURE, env.STRIPE_WEBHOOK_SECRET, T - 301))).status).toBe(400);
    expect((await postWebhook(env, FIXTURE, "garbage")).status).toBe(400);
    expect(env.ORDERS.puts).toBe(0);
  });

  it("ignores unpaid sessions and other events", async () => {
    const env = makeEnv();
    const unpaid = FIXTURE.replace('"payment_status": "paid"', '"payment_status": "unpaid"');
    expect(await (await postWebhook(env, unpaid)).json()).toEqual({ received: true, recorded: false });
    const other = FIXTURE.replace('"checkout.session.completed"', '"payment_intent.created"');
    expect(await (await postWebhook(env, other)).json()).toEqual({ received: true, recorded: false });
    expect(env.ORDERS.puts).toBe(0);
  });

  it("refuses metadata it did not create", async () => {
    const env = makeEnv();
    const bad = FIXTURE.replace('"dicofre": "050520"', '"dicofre": "../../etc"');
    expect((await postWebhook(env, bad)).status).toBe(422);
    expect(env.ORDERS.puts).toBe(0);
  });

  it("accepts any of several v1 signatures (secret rotation)", async () => {
    const secret = randomSecret("whsec_");
    const good = await stripeHeader("{}", secret);
    const header = `t=${T},v1=${"0".repeat(64)},${good.split(",")[1]}`;
    expect(await verifyStripeSignature("{}", header, secret, T)).toEqual({ ok: true });
  });
});

describe("GET /api/order/:id and /api/report/:token", () => {
  async function paidEnv() {
    const env = makeEnv();
    await postWebhook(env, FIXTURE);
    env.REPORTS.objects.set(reportKey("0.1.0", "pt", "050520"), new TextEncoder().encode("%PDF-1.7 pt"));
    env.REPORTS.objects.set(reportKey("0.1.0", "en", "050520"), new TextEncoder().encode("%PDF-1.7 en"));
    return env;
  }
  const get = (env: ReturnType<typeof makeEnv>, path: string, at = now) => handle(new Request(`https://pnct.singledev.eu${path}`), env, fetch, at);

  it("hands out links for both languages and streams the PDF", async () => {
    const env = await paidEnv();
    const res = await get(env, `/api/order/${SESSION}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; lang: string; links: Record<string, string> };
    expect(body.status).toBe("paid");
    expect(body.lang).toBe("pt");
    const pdf = await get(env, body.links.pt);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("Content-Type")).toBe("application/pdf");
    expect(pdf.headers.get("Content-Disposition")).toBe('attachment; filename="pnct-report-050520-pt.pdf"');
    expect(pdf.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await pdf.text()).toBe("%PDF-1.7 pt");
    expect(await (await get(env, body.links.en)).text()).toBe("%PDF-1.7 en");
  });

  it("says pending before the webhook, and expired after the download window", async () => {
    const env = makeEnv();
    expect((await get(env, `/api/order/${SESSION}`)).status).toBe(404);
    const paid = await paidEnv();
    expect((await get(paid, `/api/order/${SESSION}`, () => NOW + 31 * 86400000)).status).toBe(410);
    expect((await get(paid, "/api/order/not-an-order")).status).toBe(400);
  });

  it("rejects expired, tampered and foreign tokens", async () => {
    const env = await paidEnv();
    const exp = T + 900;
    const token = await signToken({ o: SESSION, d: "050520", l: "pt", v: "0.1.0", exp }, env.TOKEN_SECRET);
    expect((await get(env, `/api/report/${token}`, () => (exp + 1) * 1000)).status).toBe(410);
    const [body, sig] = token.split(".");
    const forged = btoa(JSON.stringify({ o: SESSION, d: "110656", l: "pt", v: "0.1.0", exp })).replace(/=+$/, "");
    expect((await get(env, `/api/report/${forged}.${sig}`)).status).toBe(403);
    expect((await get(env, `/api/report/${body}.${sig.slice(0, -2)}xx`)).status).toBe(403);
    const foreign = await signToken({ o: SESSION, d: "050520", l: "pt", v: "0.1.0", exp }, randomSecret(""));
    expect((await get(env, `/api/report/${foreign}`)).status).toBe(403);
    expect(env.REPORTS.gets).toEqual([]); // R2 is never touched for a bad token
  });

  it("falls back to the current version when the bought one was cleaned up", async () => {
    const env = await paidEnv();
    const token = await signToken({ o: SESSION, d: "050520", l: "en", v: "0.0.9", exp: T + 900 }, env.TOKEN_SECRET);
    const res = await get(env, `/api/report/${token}`);
    expect(await res.text()).toBe("%PDF-1.7 en");
    expect(env.REPORTS.gets).toEqual(["reports/0.0.9/en/050520.pdf", "reports/0.1.0/en/050520.pdf"]);
  });

  it("404s a parish whose file is missing", async () => {
    const env = makeEnv();
    const token = await signToken({ o: SESSION, d: "110656", l: "en", v: "0.1.0", exp: T + 900 }, env.TOKEN_SECRET);
    expect((await get(env, `/api/report/${token}`)).status).toBe(404);
  });
});

describe("tokens", () => {
  it("round-trips and checks its fields", async () => {
    const secret = randomSecret("");
    const p = { o: SESSION, d: "050520", l: "en" as const, v: "0.1.0", exp: T + 60 };
    expect(await verifyToken(await signToken(p, secret), secret, T)).toEqual({ ok: true, payload: p });
    expect(await verifyToken("a.b.c", secret, T)).toEqual({ ok: false, reason: "malformed" });
    expect(await verifyToken("!!.??", secret, T)).toEqual({ ok: false, reason: "malformed" });
  });
});

it("answers unknown paths with 404", async () => {
  expect((await handle(new Request("https://pnct.singledev.eu/api/nope"), makeEnv())).status).toBe(404);
});
