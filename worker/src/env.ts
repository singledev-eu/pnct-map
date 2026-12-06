/**
 * The Worker's bindings (wrangler.toml) and the minimal shapes of R2 and KV it uses. Structural types
 * instead of @cloudflare/workers-types, so the tests can pass in-memory fakes (test/fakes.ts).
 */

export interface R2ObjectBodyLike {
  body: ReadableStream;
  size: number;
  httpEtag: string;
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
}

export interface KVLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface Env {
  /** Private R2 bucket with reports/<version>/<lang>/<dicofre>.pdf. Never public. */
  REPORTS: R2BucketLike;
  /** Orders: order:<checkout session id> -> {dicofre, lang, version, created}. Nothing else. */
  ORDERS: KVLike;

  /** The site that may start a checkout (CORS / Origin check), e.g. https://pnct.singledev.eu */
  SITE_ORIGIN: string;
  /** The report version the checkout sells (scripts/report_model.py REPORT_VERSION). */
  REPORT_VERSION: string;
  /** Stripe Price id of the one product (test mode in Phase 0). Not a secret. */
  STRIPE_PRICE_ID: string;
  /** Days after the purchase during which /api/order/:id hands out download links. */
  DOWNLOAD_DAYS: string;
  /** Days an order record is kept in KV (then KV deletes it). */
  ORDER_RETENTION_DAYS: string;
  /** Phase 0 guard: a live secret key is refused unless this is exactly "yes". */
  ALLOW_LIVE?: string;

  // Secrets, set by the owner with `npx wrangler@4.149.0 secret put <NAME>`; never in the repo.
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  /** Random 32+ bytes (hex/base64) used to sign download tokens. */
  TOKEN_SECRET: string;
}

export const LANGS = ["en", "pt"] as const;
export type Lang = (typeof LANGS)[number];
