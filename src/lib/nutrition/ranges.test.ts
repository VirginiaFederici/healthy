import { describe, expect, it } from "vitest";
import {
  midpoint,
  normalizeRange,
  progressToward,
  scaleRange,
  statusAgainst,
  sumRanges,
} from "./ranges";

describe("range math", () => {
  it("midpoint", () => {
    expect(midpoint({ low: 20, high: 30 })).toBe(25);
    expect(midpoint({ low: 0, high: 0 })).toBe(0);
  });

  it("sumRanges adds lows and highs, empty is zero", () => {
    expect(sumRanges([])).toEqual({ low: 0, high: 0 });
    expect(
      sumRanges([
        { low: 10, high: 20 },
        { low: 5, high: 7.5 },
      ]),
    ).toEqual({ low: 15, high: 27.5 });
  });

  it("scaleRange (e.g. 'media porción')", () => {
    expect(scaleRange({ low: 30, high: 40 }, 0.5)).toEqual({ low: 15, high: 20 });
    expect(() => scaleRange({ low: 1, high: 2 }, -1)).toThrow(RangeError);
    expect(() => scaleRange({ low: 1, high: 2 }, Number.NaN)).toThrow(RangeError);
  });

  it("normalizeRange swaps reversed ranges", () => {
    expect(normalizeRange({ low: 9, high: 3 })).toEqual({ low: 3, high: 9 });
    expect(normalizeRange({ low: 3, high: 9 })).toEqual({ low: 3, high: 9 });
  });

  it("statusAgainst uses inclusive bounds", () => {
    const target = { min: 100, max: 125 };
    expect(statusAgainst(99.9, target)).toBe("below");
    expect(statusAgainst(100, target)).toBe("within");
    expect(statusAgainst(125, target)).toBe("within");
    expect(statusAgainst(125.1, target)).toBe("above");
  });

  it("progressToward is clamped to 0..1", () => {
    expect(progressToward(50, { min: 100, max: 125 })).toBe(0.5);
    expect(progressToward(200, { min: 100, max: 125 })).toBe(1);
    expect(progressToward(-5, { min: 100, max: 125 })).toBe(0);
    expect(progressToward(5, { min: 0, max: 10 })).toBe(1);
  });
});
