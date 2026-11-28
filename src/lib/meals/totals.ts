import { midpoint, sumRanges, type LowHigh } from "@/lib/nutrition/ranges";
import { LOW_PROTEIN_MEAL_G } from "@/lib/nutrition/targets";
import { MAIN_MEALS, type MealType } from "./schema";

export interface ItemRanges {
  kcal_low: number;
  kcal_high: number;
  protein_g_low: number;
  protein_g_high: number;
  carbs_g_low: number;
  carbs_g_high: number;
  fat_g_low: number;
  fat_g_high: number;
  fiber_g_low: number;
  fiber_g_high: number;
}

export interface Totals {
  kcal: LowHigh;
  protein: LowHigh;
  carbs: LowHigh;
  fat: LowHigh;
  fiber: LowHigh;
}

const num = (v: number | string) => Number(v);

export function totalsOf(items: readonly ItemRanges[]): Totals {
  const pick = (lo: keyof ItemRanges, hi: keyof ItemRanges) =>
    sumRanges(items.map((i) => ({ low: num(i[lo]), high: num(i[hi]) })));
  return {
    kcal: pick("kcal_low", "kcal_high"),
    protein: pick("protein_g_low", "protein_g_high"),
    carbs: pick("carbs_g_low", "carbs_g_high"),
    fat: pick("fat_g_low", "fat_g_high"),
    fiber: pick("fiber_g_low", "fiber_g_high"),
  };
}

/** Midpoints, used for today's bars (product rule). */
export function midpoints(t: Totals) {
  return {
    kcal: midpoint(t.kcal),
    protein: midpoint(t.protein),
    carbs: midpoint(t.carbs),
    fat: midpoint(t.fat),
    fiber: midpoint(t.fiber),
  };
}

/** Main meals under 20 g protein (midpoint) get a suggestion. */
export function isLowProteinMainMeal(mealType: MealType, items: readonly ItemRanges[]): boolean {
  if (!MAIN_MEALS.includes(mealType) || items.length === 0) return false;
  return midpoint(totalsOf(items).protein) < LOW_PROTEIN_MEAL_G;
}

/** Scales an AI item's ranges when the user changes the portion amount (e.g. 1 → ½ palma). */
export function rescaleItem<T extends ItemRanges & { portion_amount: number }>(
  item: T,
  newAmount: number,
  grams?: { grams_low: number; grams_high: number },
): T {
  if (!(item.portion_amount > 0) || !(newAmount > 0)) return item;
  const f = newAmount / item.portion_amount;
  const r = (n: number) => Math.round(n * f * 10) / 10;
  return {
    ...item,
    portion_amount: newAmount,
    kcal_low: r(item.kcal_low),
    kcal_high: r(item.kcal_high),
    protein_g_low: r(item.protein_g_low),
    protein_g_high: r(item.protein_g_high),
    carbs_g_low: r(item.carbs_g_low),
    carbs_g_high: r(item.carbs_g_high),
    fat_g_low: r(item.fat_g_low),
    fat_g_high: r(item.fat_g_high),
    fiber_g_low: r(item.fiber_g_low),
    fiber_g_high: r(item.fiber_g_high),
    ...(grams ? { grams_low: r(grams.grams_low), grams_high: r(grams.grams_high) } : {}),
  };
}
