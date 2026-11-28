import { describe, expect, it } from "vitest";
import { measurementSchema } from "./schema";

const s = measurementSchema("2026-11-28");

describe("measurementSchema", () => {
  it("accepts weight only, waist only, or both (comma decimals)", () => {
    expect(s.parse({ date: "2026-11-28", weight_kg: "62,3", waist_cm: "" })).toEqual({
      date: "2026-11-28",
      weight_kg: 62.3,
      waist_cm: undefined,
    });
    expect(s.parse({ date: "2026-11-01", weight_kg: "", waist_cm: "74" }).waist_cm).toBe(74);
  });

  it("needs at least one value", () => {
    const r = s.safeParse({ date: "2026-11-28", weight_kg: "", waist_cm: "" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/Completá/);
  });

  it("rejects future dates, impossible dates and implausible values", () => {
    expect(s.safeParse({ date: "2026-11-29", weight_kg: "62" }).success).toBe(false);
    expect(s.safeParse({ date: "2026-02-30", weight_kg: "62" }).success).toBe(false);
    expect(s.safeParse({ date: "2026-11-28", weight_kg: "620" }).success).toBe(false);
    expect(s.safeParse({ date: "2026-11-28", waist_cm: "20" }).success).toBe(false);
  });
});
