import DATA from "../data/future.json";
import { describe, expect, it } from "vitest";
import { climateFor, FUTURE_META, type FutureData, periodOf, populationFor, SCENARIOS, YEARS } from "./future";
import { STRINGS } from "./strings";

const data = DATA as FutureData;

describe("the next 30 years", () => {
  it("covers about 30 years in Eurostat's own five-year steps, so no year is interpolated", () => {
    expect(YEARS).toEqual([2025, 2030, 2035, 2040, 2045, 2050, 2055]);
  });

  it("puts every slider year in one 30-year period", () => {
    expect(YEARS.map(periodOf)).toEqual([...Array(4).fill("2011-2040"), ...Array(3).fill("2041-2070")]);
    expect(() => periodOf(2071)).toThrow();
  });

  it("reads the flat list in the order variable, period, scenario, stat", () => {
    // 3 variables x 2 periods x 3 scenarios x 3 stats: each number is its own position
    const next = Array.from({ length: 54 }, (_, i) => i * 10);
    const d: FutureData = { parishes: { "010101": { ref: [150, 300, 800], next } }, regions: {}, concelhos: {} };
    const v = climateFor(d, "010101", 2050, "ssp585")!;
    expect(v[0]).toMatchObject({ id: "tmean", reference: 15, median: 15, min: 16, max: 17 }); // positions 15-17, tenths
    expect(v[2]).toMatchObject({ id: "rain", reference: 800, median: 510, min: 520, max: 530, digits: 0 }); // positions 51-53, whole mm
    expect(climateFor(d, "010101", 2025, "ssp126")![1]).toMatchObject({ id: "tmax", median: 18 });
  });

  it("has every parish, with the median inside the range of the models", () => {
    const codes = Object.keys(data.parishes);
    expect(codes).toHaveLength(3049);
    for (const code of codes)
      for (const year of [2025, 2055])
        for (const s of SCENARIOS)
          for (const v of climateFor(data, code, year, s)!) {
            expect(v.min <= v.median && v.median <= v.max, `${code} ${v.id}`).toBe(true);
            expect(Number.isFinite(v.reference)).toBe(true);
          }
  });

  it("gives every parish its region's population, starting from the same value in every variant", () => {
    for (const code of Object.keys(data.parishes)) {
      const p = populationFor(data, code, 2025)!;
      expect(p.min).toBe(p.max);
      expect(p.baseline).toBe(p.start);
      const later = populationFor(data, code, 2055)!;
      expect(later.min <= later.baseline && later.baseline <= later.max).toBe(true);
    }
  });

  it("answers null for an unknown parish and throws for an unknown scenario", () => {
    expect(climateFor(data, "999999", 2055, "ssp370")).toBeNull();
    expect(populationFor(data, "999999", 2055)).toBeNull();
    expect(() => climateFor(data, Object.keys(data.parishes)[0], 2055, "ssp245")).toThrow();
  });

  it("names every scenario and variable in both languages", () => {
    for (const s of [STRINGS.en.future, STRINGS.pt.future]) {
      expect(Object.keys(s.scenarios)).toEqual([...SCENARIOS]);
      expect(Object.keys(s.variables)).toEqual(FUTURE_META.climate.variables.map((v) => v.id));
    }
  });

  it("carries a licence, a link and a date for both sources", () => {
    for (const s of [FUTURE_META.climate, FUTURE_META.population]) {
      expect(s.url).toMatch(/^https:/);
      expect(s.licence).toBeTruthy();
      expect(s.fetched).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
  });
});
