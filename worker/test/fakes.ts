import type { Env, KVLike, R2BucketLike, R2ObjectBodyLike } from "../src/env";

export class FakeKV implements KVLike {
  store = new Map<string, { value: string; ttl?: number }>();
  puts = 0;
  async get(key: string) {
    return this.store.get(key)?.value ?? null;
  }
  async put(key: string, value: string, options?: { expirationTtl?: number }) {
    this.puts++;
    this.store.set(key, { value, ttl: options?.expirationTtl });
  }
}

export class FakeR2 implements R2BucketLike {
  objects = new Map<string, Uint8Array<ArrayBuffer>>();
  gets: string[] = [];
  async get(key: string): Promise<R2ObjectBodyLike | null> {
    this.gets.push(key);
    const b = this.objects.get(key);
    if (!b) return null;
    return { body: new Response(b).body!, size: b.length, httpEtag: `"etag-${b.length}"` };
  }
}

/** A random secret generated per test run: never a real key. */
export function randomSecret(prefix: string): string {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return prefix + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function makeEnv(over: Partial<Env> = {}): Env & { ORDERS: FakeKV; REPORTS: FakeR2 } {
  return {
    REPORTS: new FakeR2(),
    ORDERS: new FakeKV(),
    SITE_ORIGIN: "https://pnct.singledev.eu",
    REPORT_VERSION: "0.1.0",
    STRIPE_PRICE_ID: "price_test_fixture",
    DOWNLOAD_DAYS: "30",
    ORDER_RETENTION_DAYS: "90",
    STRIPE_SECRET_KEY: randomSecret("sk_test_"),
    STRIPE_WEBHOOK_SECRET: randomSecret("whsec_"),
    TOKEN_SECRET: randomSecret(""),
    ...over,
  } as Env & { ORDERS: FakeKV; REPORTS: FakeR2 };
}
