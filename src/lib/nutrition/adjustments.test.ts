import { describe, expect, it } from "vitest";
import { suggestAdjustment, type Measurement } from "./adjustments";

const TODAY = "2026-11-28";

/** Builds a daily series ending `daysAgoEnd` days before TODAY. */
function series(values: Array<[daysAgo: number, value: number]>): Measurement[] {
  return values.map(([daysAgo, value]) => {
    const d = new Date(Date.parse(TODAY) - daysAgo * 86_400_000);
    return { date: d.toISOString().slice(0, 10), value };
  });
}

describe("suggestAdjustment", () => {
  it("needs a recent week and a 3-5 week old baseline", () => {
    expect(suggestAdjustment([], [], TODAY)).toEqual({ kind: "not_enough_data" });
    expect(suggestAdjustment(series([[0, 62]]), [], TODAY)).toEqual({ kind: "not_enough_data" });
    expect(suggestAdjustment(series([[28, 62]]), [], TODAY)).toEqual({ kind: "not_enough_data" });
  });

  it("suggests +1/2 starch when weight drops more than 1 kg", () => {
    const w = series([
      [28, 62.4],
      [27, 62.2],
      [2, 61.1],
      [0, 61.0],
    ]);
    expect(suggestAdjustment(w, [], TODAY)).toEqual({
      kind: "add_half_starch",
      weightChangeKg: -1.2,
    });
  });

  it("does not react to exactly -1 kg", () => {
    const w = series([
      [28, 62],
      [0, 61],
    ]);
    expect(suggestAdjustment(w, [], TODAY).kind).toBe("keep");
  });

  it("suggests -1/2 starch at dinner when weight and waist both rise", () => {
    const w = series([
      [28, 62],
      [0, 63],
    ]);
    const waist = series([
      [30, 74],
      [1, 75.5],
    ]);
    expect(suggestAdjustment(w, waist, TODAY)).toEqual({
      kind: "remove_half_starch_dinner",
      weightChangeKg: 1,
      waistChangeCm: 1.5,
    });
  });

  it("keeps everything when weight rises but waist does not (likely muscle/water)", () => {
    const w = series([
      [28, 62],
      [0, 63],
    ]);
    const waist = series([
      [30, 74],
      [1, 74],
    ]);
    expect(suggestAdjustment(w, waist, TODAY)).toEqual({
      kind: "keep",
      weightChangeKg: 1,
      waistChangeCm: 0,
    });
  });

  it("asks for a waist measurement when weight rises and there is no recent waist", () => {
    const w = series([
      [28, 62],
      [0, 63],
    ]);
    const oldWaist = series([[60, 74]]);
    expect(suggestAdjustment(w, oldWaist, TODAY)).toEqual({
      kind: "measure_waist",
      weightChangeKg: 1,
    });
  });

  it("averages noisy days instead of using a single weigh-in", () => {
    const w = series([
      [30, 62],
      [28, 62],
      [25, 62],
      [6, 61.2],
      [3, 62.8],
      [0, 62],
    ]);
    expect(suggestAdjustment(w, [], TODAY)).toEqual({
      kind: "keep",
      weightChangeKg: 0,
      waistChangeCm: null,
    });
  });
});
