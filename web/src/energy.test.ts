import DATA from "../data/energy.json";
import TOPO from "../data/future.json";
import { describe, expect, it } from "vitest";
import { ENERGY_META, type EnergyData, energyLines, MAX_AREAS } from "./energy";
import { setLang, STRINGS } from "./strings";

const data = DATA as unknown as EnergyData;

describe("mining and energy", () => {
  it("lists the lithium mine in Covas do Barroso as DGEG registers it: one area granted, one applied for", () => {
    setLang("en");
    const { areas, more } = energyLines(data, "170208");
    const barroso = areas.filter((a) => a.title === "Mining area: MINA DO BARROSO");
    expect(barroso.map((a) => a.detail.split(" · ")[0]).sort()).toEqual(["applied for", "granted"]);
    expect(barroso[0].detail).toContain("feldspar, lithium, quartz");
    expect(more).toBe(0);
  });

  it("says turbines and plants with and without an operating licence apart", () => {
    setLang("en");
    const d: EnergyData = { areas: [], parishes: { "010101": { w: [29, 10], s: [0, 0, 1, 0] }, "010102": { w: [1, 0] } } };
    expect(energyLines(d, "010101").wind).toBe("29 with an operating licence; 10 licensed, without an operating licence yet");
    expect(energyLines(d, "010101").solar).toBe("1 licensed, without an operating licence yet (<1 ha here)");
    expect(energyLines(d, "010102")).toEqual({ areas: [], more: 0, wind: "1 with an operating licence", solar: null });
    expect(energyLines(d, "999999")).toEqual({ areas: [], more: 0, wind: null, solar: null });
  });

  it("lists the largest areas and counts the rest", () => {
    const d: EnergyData = { areas: [["mining", "granted", "A", []]], parishes: { "010101": { m: Array.from({ length: MAX_AREAS + 2 }, (_, i) => [0, 100 - i, 0] as [number, number, number]) } } };
    const r = energyLines(d, "010101");
    expect(r.areas).toHaveLength(MAX_AREAS);
    expect(r.more).toBe(2);
    expect(r.areas[0].detail).toContain("100 ha");
    expect(r.areas[0].detail).toContain("<1%");
  });

  it("has only known parishes, areas and sensible numbers, largest area first", () => {
    const known = new Set(Object.keys((TOPO as { parishes: object }).parishes));
    for (const [code, p] of Object.entries(data.parishes)) {
      expect(known.has(code), code).toBe(true);
      const hectares = (p.m ?? []).map((a) => a[1]);
      expect(hectares).toEqual([...hectares].sort((a, b) => b - a));
      for (const [i, , percent] of p.m ?? []) {
        expect(data.areas[i]).toBeDefined();
        expect(percent).toBeLessThanOrEqual(100);
      }
      expect((p.w?.[0] ?? 1) + (p.w?.[1] ?? 0)).toBeGreaterThan(0);
    }
  });

  it("names every mineral, status and source in both languages", () => {
    for (const s of [STRINGS.en.energy, STRINGS.pt.energy]) {
      for (const [kind, status, , minerals] of data.areas) {
        expect(s.kinds[kind]).toBeTruthy();
        expect(s.statuses[status]).toBeTruthy();
        for (const m of minerals) expect(s.minerals[m], m).toBeTruthy();
      }
      for (const src of ENERGY_META.sources) expect(s.sources[src.id]).toBeTruthy();
    }
  });

  it("holds no person's name: the register's technical directors are dropped", () => {
    expect(JSON.stringify(data.areas[0])).not.toMatch(/Diretor|Titular/);
    expect(data.areas.every((a) => a.length === 4)).toBe(true);
  });
});
