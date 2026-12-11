// The SQL helpers of scripts/interest_report.mjs and interest_purge.mjs (scripts/d1.mjs): the purge's
// WHERE clause, the 12-month cutoff, email normalising and quoting. The wrangler calls themselves were
// run by hand against the preview database (docs/reports/fake-door-followups.md).
import { describe, expect, it } from "vitest";

const mod = <T>(name: string) => import(/* @vite-ignore */ name) as Promise<T>;
const { cutoff12Months, normaliseEmail, purgeWhere, sqlString } = await mod<{
  cutoff12Months: (now?: Date) => string;
  normaliseEmail: (raw: unknown) => string | null;
  purgeWhere: (o?: { email?: string | null; now?: Date }) => string;
  sqlString: (s: string) => string;
}>(new URL("../scripts/d1.mjs", import.meta.url).href);

describe("interest scripts: SQL helpers", () => {
  it("the cutoff is the same instant one calendar year earlier (UTC), so ISO strings compare correctly", () => {
    expect(cutoff12Months(new Date("2027-12-11T09:30:00.000Z"))).toBe("2026-12-11T09:30:00.000Z");
    expect(cutoff12Months(new Date("2028-02-29T12:00:00.000Z"))).toBe("2027-03-01T12:00:00.000Z"); // no 29 Feb 2027
    expect("2026-12-11T09:29:59.999Z" < cutoff12Months(new Date("2027-12-11T09:30:00.000Z"))).toBe(true);
  });

  it("purges by age, or by one email as the API stores it", () => {
    expect(purgeWhere({ now: new Date("2027-12-11T00:00:00.000Z") })).toBe("ts < '2026-12-11T00:00:00.000Z'");
    expect(purgeWhere({ email: "someone@example.org" })).toBe("email = 'someone@example.org'");
  });

  it("normalises an email like the API (trim, lower case) and refuses anything that isn't one", () => {
    expect(normaliseEmail("  Someone@Example.ORG ")).toBe("someone@example.org");
    for (const bad of ["", "nope", "a b@c.pt", "a@b", `${"a".repeat(250)}@b.pt`, undefined]) expect(normaliseEmail(bad)).toBeNull();
  });

  it("quotes a string for SQL: a quote in an address can't end the literal", () => {
    expect(sqlString("o'brien@example.org")).toBe("'o''brien@example.org'");
    const tricky = normaliseEmail("x'OR'1'='1@e.pt"); // no spaces, so it passes the shape check
    expect(tricky).toBe("x'or'1'='1@e.pt");
    expect(purgeWhere({ email: tricky })).toBe("email = 'x''or''1''=''1@e.pt'");
  });
});
