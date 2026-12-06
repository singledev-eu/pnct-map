import { describe, expect, it } from "vitest";
import TOPO from "../data/pnct.topo.json";
import { CONCELHO_CODE, featureId, PARISH_CODE } from "./data";
import { formatHash, readHash } from "./hash";
import { parseCodes } from "./shortlist";

interface Props {
  dicofre: string;
}
const PARISH_CODES = (TOPO as unknown as { objects: { parishes: { geometries: { properties: Props }[] } } }).objects.parishes.geometries.map((g) => g.properties.dicofre);
const CONCELHO_CODES = [...new Set(PARISH_CODES.map((c) => c.slice(0, 4)))];

describe("parish codes with letters (CAOP: Barcelos 0302FA–FN, Guimarães 0308FA–FE)", () => {
  it("the patterns match every shipped code", () => {
    expect(PARISH_CODES).toHaveLength(3049);
    expect(PARISH_CODES.filter((c) => !PARISH_CODE.test(c))).toEqual([]);
    expect(CONCELHO_CODES.filter((c) => !CONCELHO_CODE.test(c))).toEqual([]);
    expect(PARISH_CODES.filter((c) => !/^\d{6}$/.test(c))).toHaveLength(18);
  });

  it("feature ids are unique (decimal parsing gave all 13 Barcelos letter codes id 302)", () => {
    const ids = PARISH_CODES.map(featureId);
    expect(new Set(ids).size).toBe(PARISH_CODES.length);
    expect(ids.every((id) => Number.isSafeInteger(id) && id >= 0)).toBe(true);
    expect(featureId("050520")).toBe(50520); // all-digit ids unchanged
    expect(featureId("0302FA")).not.toBe(featureId("0302FB"));
    expect(new Set(CONCELHO_CODES.map(featureId)).size).toBe(CONCELHO_CODES.length);
  });

  it("round-trips a letter code through the hash", () => {
    const hash = formatHash("#map=11/41.53/-8.62", { f: "0302FA" });
    expect(hash).toBe("map=11/41.53/-8.62&f=0302FA");
    expect(readHash(`#${hash}`).parish).toBe("0302FA");
    expect(readHash(`#${formatHash(hash, { f: null, c: "0302" })}`)).toMatchObject({ parish: null, concelho: "0302" });
  });

  it.each(["0302fa", "0302F", "0302FAA", "030 2FA", "0302A1", "F302FA", "0302-A", ""])("rejects %j", (code) => {
    expect(readHash(`#f=${encodeURIComponent(code)}`).parish).toBeNull();
  });

  it("keeps letter codes in a shared shortlist", () => {
    expect(parseCodes("0302FA,050520,0302,0302fa,9999999")).toEqual(["0302FA", "050520", "0302"]);
  });
});
