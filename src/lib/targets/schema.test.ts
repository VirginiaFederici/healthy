import { describe, expect, it } from "vitest";
import { targetsFormSchema } from "./schema";

const valid = {
  kcal_rest_min: "2110",
  kcal_rest_max: "2340",
  kcal_gym_min: "2350",
  kcal_gym_max: "2600",
  protein_g_min: "110",
  protein_g_max: "130",
  carbs_rest_g_min: "250",
  carbs_rest_g_max: "305",
  carbs_gym_g_min: "310",
  carbs_gym_g_max: "365",
  fat_g_min: "60",
  fat_g_max: "85",
  fiber_g_min: "25",
  fiber_g_max: "35",
  meals_per_day: "4",
  protein_per_meal_g_min: "25",
  protein_per_meal_g_max: "35",
};

describe("targetsFormSchema", () => {
  it("accepts and rounds valid input", () => {
    const r = targetsFormSchema.parse({ ...valid, protein_g_min: "110,4" });
    expect(r.protein_g_min).toBe(110);
  });

  it("flags min > max on the min field", () => {
    const r = targetsFormSchema.safeParse({ ...valid, fat_g_min: "90" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ path: ["fat_g_min"] });
  });

  it("rejects out-of-range and non-numeric values", () => {
    expect(targetsFormSchema.safeParse({ ...valid, kcal_rest_min: "100" }).success).toBe(false);
    expect(targetsFormSchema.safeParse({ ...valid, protein_g_max: "mucho" }).success).toBe(false);
  });
});
