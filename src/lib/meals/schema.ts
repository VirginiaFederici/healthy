import { z } from "zod";
import { PORTION_UNITS } from "@/lib/ai/meal-schema";

export const MEAL_TYPES = ["desayuno", "almuerzo", "merienda", "cena", "colacion"] as const;
export type MealType = (typeof MEAL_TYPES)[number];
/** The 4 main meals checked for protein (colación is a snack). */
export const MAIN_MEALS: readonly MealType[] = ["desayuno", "almuerzo", "merienda", "cena"];

const amount = (max: number) => z.number().finite().min(0).max(max);

export const mealItemInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    portion_amount: z.number().finite().gt(0).max(2000),
    portion_unit: z.enum(PORTION_UNITS),
    grams_estimate: amount(5000).nullable(),
    kcal_low: amount(5000),
    kcal_high: amount(5000),
    protein_g_low: amount(500),
    protein_g_high: amount(500),
    carbs_g_low: amount(500),
    carbs_g_high: amount(500),
    fat_g_low: amount(500),
    fat_g_high: amount(500),
    fiber_g_low: amount(200),
    fiber_g_high: amount(200),
    b12_rich: z.boolean(),
    source: z.enum(["ai", "user", "idea"]),
    ai_item_index: z.number().int().min(0).max(50).nullable(),
  })
  .refine(
    (i) =>
      i.kcal_low <= i.kcal_high &&
      i.protein_g_low <= i.protein_g_high &&
      i.carbs_g_low <= i.carbs_g_high &&
      i.fat_g_low <= i.fat_g_high &&
      i.fiber_g_low <= i.fiber_g_high,
    { error: "range" },
  );

export const saveMealSchema = z.object({
  meal_type: z.enum(MEAL_TYPES),
  note: z
    .string()
    .trim()
    .max(300)
    .transform((s) => s || null),
  photo_id: z.uuid().nullable(),
  ai_estimate_id: z.uuid().nullable(),
  items: z.array(mealItemInputSchema).min(1).max(30),
});

export type MealItemInput = z.infer<typeof mealItemInputSchema>;
export type SaveMealInput = z.infer<typeof saveMealSchema>;

/** Default meal type from the local hour. */
export function mealTypeForHour(hour: number): MealType {
  if (hour < 11) return "desayuno";
  if (hour < 15) return "almuerzo";
  if (hour < 19) return "merienda";
  return "cena";
}
