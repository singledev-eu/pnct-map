// A build with the fake-door test off must not contain its words, styles or endpoints: they'd be readable in the page's
// source. Run after a build: node scripts/check_offer_absent.mjs [dist]. Does nothing when the switch is on.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fakeDoorOn } from "../fakedoor-switch.ts";
import { FAKE_DOOR_STRINGS } from "../src/strings.fakedoor.ts";

const dir = process.argv[2] ?? "dist";
const target = process.env.DEPLOY_TARGET === "preview" ? "preview" : "production";
if (fakeDoorOn(readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8"), target, process.env.FAKE_DOOR)) process.exit(0);
const words = Object.values(FAKE_DOOR_STRINGS).flatMap((s) => [s.title, s.notYet, s.contents, s.consent, s.button("€").replace("€", "").trim().replace(/:$/, ""), s.privacy[1].body.slice(0, 60)]);
const look = [...words, "report-button", "interest-form", "/api/interest", "land report"].map((x) => x.toLowerCase());
const files = readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.(html|js|css|json|txt|webmanifest|map)$/.test(f) && !f.startsWith("data"));
if (!files.includes("index.html")) throw new Error(`no build in ${dir}`);
const hits = files.flatMap((f) => {
  const text = readFileSync(join(dir, f), "utf8").toLowerCase();
  return look.filter((w) => text.includes(w)).map((w) => `${f}: ${w}`);
});
if (hits.length) {
  console.error("check_offer_absent: REFUSED, the build contains the fake-door test's text:\n" + hits.join("\n"));
  process.exit(1);
}
console.log(`check_offer_absent: nothing of the fake-door test in ${files.length} files of ${dir}`);
