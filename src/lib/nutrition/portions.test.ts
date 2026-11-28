import { describe, expect, it } from "vitest";
import { formatAmount, gramsForPortions, HAND_PORTION_GRAMS, portionLabel } from "./portions";

describe("hand-portion conversions (domain rules)", () => {
  it("matches the brief's equivalences", () => {
    expect(HAND_PORTION_GRAMS.protein.grams).toEqual({ low: 100, high: 120 });
    expect(HAND_PORTION_GRAMS.nuts.grams).toEqual({ low: 20, high: 30 });
    expect(HAND_PORTION_GRAMS.oats.grams).toEqual({ low: 40, high: 50 });
    expect(HAND_PORTION_GRAMS.yogurt.grams).toEqual({ low: 170, high: 200 });
  });

  it("scales by amount", () => {
    expect(gramsForPortions("protein", 1.5)).toEqual({ low: 150, high: 180 });
    expect(gramsForPortions("protein", 0)).toEqual({ low: 0, high: 0 });
    expect(() => gramsForPortions("protein", -1)).toThrow(RangeError);
  });
});

describe("labels", () => {
  it.each([
    [1, "1"],
    [0.5, "½"],
    [1.5, "1½"],
    [2.25, "2¼"],
    [0.75, "¾"],
    [1.99, "2"],
    [0, "0"],
  ])("formatAmount(%d) = %s", (n, text) => {
    expect(formatAmount(n)).toBe(text);
  });

  it("singular/plural and grams", () => {
    expect(portionLabel(1, "palm")).toBe("1 palma");
    expect(portionLabel(0.5, "fist")).toBe("½ puño");
    expect(portionLabel(2, "thumb")).toBe("2 pulgares");
    expect(portionLabel(150.4, "gram")).toBe("150 g");
  });
});
