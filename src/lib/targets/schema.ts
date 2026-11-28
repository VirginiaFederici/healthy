import { z } from "zod";
import { t } from "@/i18n";
import { decimal } from "@/lib/forms/decimal";

const n = (min: number, max: number) =>
  decimal(t.targets.errors.number, min, max).transform((v) => Math.round(v));

/** Pairs of [minField, maxField] validated as ranges. */
export const TARGET_RANGE_FIELDS = [
  ["kcal_rest_min", "kcal_rest_max"],
  ["kcal_gym_min", "kcal_gym_max"],
  ["protein_g_min", "protein_g_max"],
  ["carbs_rest_g_min", "carbs_rest_g_max"],
  ["carbs_gym_g_min", "carbs_gym_g_max"],
  ["fat_g_min", "fat_g_max"],
  ["fiber_g_min", "fiber_g_max"],
  ["protein_per_meal_g_min", "protein_per_meal_g_max"],
] as const;

export const targetsFormSchema = z
  .object({
    kcal_rest_min: n(800, 6000),
    kcal_rest_max: n(800, 6000),
    kcal_gym_min: n(800, 6000),
    kcal_gym_max: n(800, 6000),
    protein_g_min: n(20, 400),
    protein_g_max: n(20, 400),
    carbs_rest_g_min: n(0, 900),
    carbs_rest_g_max: n(0, 900),
    carbs_gym_g_min: n(0, 900),
    carbs_gym_g_max: n(0, 900),
    fat_g_min: n(10, 300),
    fat_g_max: n(10, 300),
    fiber_g_min: n(0, 100),
    fiber_g_max: n(0, 100),
    meals_per_day: n(2, 8),
    protein_per_meal_g_min: n(5, 100),
    protein_per_meal_g_max: n(5, 100),
  })
  .superRefine((v, ctx) => {
    for (const [minKey, maxKey] of TARGET_RANGE_FIELDS) {
      if (v[minKey] > v[maxKey]) {
        ctx.addIssue({ code: "custom", path: [minKey], message: t.targets.errors.range });
      }
    }
  });

export type TargetsFormInput = z.infer<typeof targetsFormSchema>;
