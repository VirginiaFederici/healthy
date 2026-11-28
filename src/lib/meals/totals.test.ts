import { describe, expect, it } from "vitest";
import { isLowProteinMainMeal, midpoints, rescaleItem, totalsOf } from "./totals";
import { mealTypeForHour, saveMealSchema } from "./schema";

const chicken = {
  portion_amount: 1,
  kcal_low: 160,
  kcal_high: 200,
  protein_g_low: 30,
  protein_g_high: 38,
  carbs_g_low: 0,
  carbs_g_high: 0,
  fat_g_low: 3,
  fat_g_high: 6,
  fiber_g_low: 0,
  fiber_g_high: 0,
};
const rice = {
  ...chicken,
  kcal_low: 180,
  kcal_high: 230,
  protein_g_low: 4,
  protein_g_high: 5,
  carbs_g_low: 40,
  carbs_g_high: 50,
  fat_g_low: 0,
  fat_g_high: 1,
  fiber_g_low: 1,
  fiber_g_high: 1,
};

describe("day totals", () => {
  it("sums ranges and uses midpoints for the bars", () => {
    const t = totalsOf([chicken, rice]);
    expect(t.kcal).toEqual({ low: 340, high: 430 });
    expect(midpoints(t).protein).toBe(38.5);
  });

  it("handles numeric strings from Postgres numeric columns", () => {
    const fromDb = { ...chicken, kcal_low: "160" as unknown as number };
    expect(totalsOf([fromDb]).kcal.low).toBe(160);
  });

  it("empty day is zero", () => {
    expect(midpoints(totalsOf([]))).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  });
});

describe("low-protein flag (< 20 g in a main meal)", () => {
  it("flags a main meal of only rice", () => {
    expect(isLowProteinMainMeal("almuerzo", [rice])).toBe(true);
  });
  it("does not flag when protein is enough, or for snacks, or empty meals", () => {
    expect(isLowProteinMainMeal("almuerzo", [chicken, rice])).toBe(false);
    expect(isLowProteinMainMeal("colacion", [rice])).toBe(false);
    expect(isLowProteinMainMeal("cena", [])).toBe(false);
  });
});

describe("rescaleItem ('media porción')", () => {
  it("halves every range", () => {
    const half = rescaleItem(chicken, 0.5);
    expect(half).toMatchObject({
      portion_amount: 0.5,
      kcal_low: 80,
      kcal_high: 100,
      protein_g_low: 15,
      protein_g_high: 19,
    });
  });
  it("ignores invalid amounts", () => {
    expect(rescaleItem(chicken, 0)).toBe(chicken);
  });
});

describe("meal schema", () => {
  const item = {
    ...chicken,
    name: "pollo",
    portion_unit: "palm",
    grams_estimate: 110,
    b12_rich: true,
    source: "ai",
    ai_item_index: 0,
  };
  const meal = {
    meal_type: "almuerzo",
    note: "",
    photo_id: null,
    ai_estimate_id: null,
    items: [item],
  };

  it("accepts a valid meal and turns an empty note into null", () => {
    expect(saveMealSchema.parse(meal).note).toBeNull();
  });
  it.each([
    ["no items", { items: [] }],
    ["reversed range", { items: [{ ...item, kcal_low: 300, kcal_high: 100 }] }],
    ["negative", { items: [{ ...item, fat_g_low: -1 }] }],
    ["bad meal type", { meal_type: "brunch" }],
    ["bad photo id", { photo_id: "../../etc" }],
  ])("rejects %s", (_l, patch) => {
    expect(saveMealSchema.safeParse({ ...meal, ...patch }).success).toBe(false);
  });

  it("default meal type by hour", () => {
    expect([8, 13, 17, 21].map(mealTypeForHour)).toEqual([
      "desayuno",
      "almuerzo",
      "merienda",
      "cena",
    ]);
  });
});
