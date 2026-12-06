import { describe, expect, it } from "vitest";
import { paidPreview } from "./paid";
import { STRINGS } from "./strings";

describe("paid report preview (Phase 0)", () => {
  it("is on only with ?paid=1", () => {
    expect(paidPreview("?paid=1")).toBe(true);
    expect(paidPreview("?lang=pt&paid=1")).toBe(true);
    for (const s of ["", "?paid=0", "?paid=true", "?paid", "?lang=pt"]) expect(paidPreview(s)).toBe(false);
  });

  it("says it is not on sale, in both languages", () => {
    expect(STRINGS.en.ui.paidNote).toMatch(/isn't on sale/);
    expect(STRINGS.pt.ui.paidNote).toMatch(/não está à venda/);
  });
});
