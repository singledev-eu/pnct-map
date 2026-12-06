// Writes src/codes.json: the 3,049 mainland DICOFRE codes the checkout accepts, from the committed
// web/data/pnct.topo.json (CAOP 2025). Re-run after a CAOP update: `npm run gen:codes`.
import { readFileSync, writeFileSync } from "node:fs";

const topo = JSON.parse(readFileSync(new URL("../../web/data/pnct.topo.json", import.meta.url), "utf8"));
const codes = topo.objects.parishes.geometries.map((g) => g.properties.dicofre).sort();
if (codes.length < 3000 || new Set(codes).size !== codes.length || !codes.every((c) => /^\d{4}(?:\d{2}|F[A-Z])$/.test(c))) {
  throw new Error(`unexpected parish codes (${codes.length})`);
}
writeFileSync(new URL("../src/codes.json", import.meta.url), JSON.stringify(codes) + "\n");
console.log(`src/codes.json: ${codes.length} codes`);
