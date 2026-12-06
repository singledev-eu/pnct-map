/**
 * Short-lived download tokens: base64url(JSON payload) "." base64url(HMAC-SHA256(payload, TOKEN_SECRET)).
 * The payload names the order, the parish, the language, the report version and the expiry; nothing
 * about the buyer. A token is minted by GET /api/order/:id and checked by GET /api/report/:token.
 */
import { fromBase64Url, hmacSha256, timingSafeEqual, toBase64Url } from "./crypto";
import { LANGS, type Lang } from "./env";

export interface TokenPayload {
  o: string; // order id (checkout session id)
  d: string; // DICOFRE
  l: Lang;
  v: string; // report version
  exp: number; // unix seconds
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export async function signToken(p: TokenPayload, secret: string): Promise<string> {
  const body = toBase64Url(enc.encode(JSON.stringify(p)));
  return `${body}.${toBase64Url(await hmacSha256(secret, body))}`;
}

export type TokenCheck = { ok: true; payload: TokenPayload } | { ok: false; reason: "malformed" | "signature" | "expired" };

export async function verifyToken(token: string, secret: string, now = Math.floor(Date.now() / 1000)): Promise<TokenCheck> {
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false, reason: "malformed" };
  const [body, sig] = parts;
  const given = fromBase64Url(sig);
  const raw = fromBase64Url(body);
  if (!given || !raw) return { ok: false, reason: "malformed" };
  if (!timingSafeEqual(given, await hmacSha256(secret, body))) return { ok: false, reason: "signature" };
  let p: TokenPayload;
  try {
    p = JSON.parse(dec.decode(raw)) as TokenPayload;
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (typeof p.o !== "string" || typeof p.d !== "string" || !LANGS.includes(p.l) || typeof p.v !== "string" || typeof p.exp !== "number") {
    return { ok: false, reason: "malformed" };
  }
  if (p.exp <= now) return { ok: false, reason: "expired" };
  return { ok: true, payload: p };
}
