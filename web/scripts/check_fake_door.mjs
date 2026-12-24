// Run first by `deploy` and `deploy:preview`: says whether this deploy shows the fake-door test, and refuses when
// the FAKE_DOOR environment variable is set, because it would switch the page but not the API (fakedoor-switch.ts).
import { readFileSync } from "node:fs";
import { fakeDoorOn } from "../fakedoor-switch.ts";

const target = process.env.DEPLOY_TARGET === "preview" ? "preview" : "production";
if (process.env.FAKE_DOOR) {
  console.error("check_fake_door: REFUSED: the FAKE_DOOR environment variable is set. Unset it; the switch for a deploy is FAKE_DOOR in web/wrangler.toml.");
  process.exit(1);
}
const on = fakeDoorOn(readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8"), target, undefined);
console.log(`check_fake_door: ${target}: the €19 fake-door test is ${on ? "ON (wrangler.toml)" : "off"}`);
