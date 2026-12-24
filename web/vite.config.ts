import { defineConfig, loadEnv } from "vite";
import { readFileSync } from "node:fs";
import { siteToken } from "./analytics.ts";
import { fakeDoorOn } from "./fakedoor-switch.ts";

// Deployed at the domain root (https://pnct.singledev.eu/). BASE_PATH overrides
// it for a sub-path build, e.g. BASE_PATH=/pnct-map/.
// CF_WEB_ANALYTICS_TOKEN (environment or a gitignored web/.env*.local) turns on Cloudflare Web
// Analytics in the build; unset, there is none (analytics.ts, README "Analytics"). The environment wins
// over the .env files: `CF_WEB_ANALYTICS_TOKEN= npm run build` builds without it, and test:e2e builds with a
// made-up token, so the whole suite runs with the beacon code in place and nothing real to report to.
// The fake-door test is off unless wrangler.toml turns it on (fakedoor-switch.ts); DEPLOY_TARGET=preview reads the
// preview section (set by `npm run deploy:preview`).
export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "CF_"), ...process.env };
  const fakeDoor = fakeDoorOn(readFileSync(new URL("./wrangler.toml", import.meta.url), "utf8"), process.env.DEPLOY_TARGET === "preview" ? "preview" : "production", process.env.FAKE_DOOR);
  return {
    base: process.env.BASE_PATH ?? "/",
    worker: { format: "es" },
    build: { target: "es2022", chunkSizeWarningLimit: 1500 },
    define: { __CF_WEB_ANALYTICS_TOKEN__: JSON.stringify(command === "build" ? siteToken(env.CF_WEB_ANALYTICS_TOKEN) : ""), __FAKE_DOOR__: JSON.stringify(fakeDoor) },
  };
});
