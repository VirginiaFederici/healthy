import type { Database } from "@/lib/supabase/database.types";
import {
  ageFromBirthYear,
  computeDefaultTargets,
  type DailyTargets,
  type Range,
  type StepsBand,
} from "@/lib/nutrition/targets";

export type TargetsRow = Database["public"]["Tables"]["targets"]["Row"];
export type TargetsInsert = Database["public"]["Tables"]["targets"]["Insert"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export function targetsToRow(
  userId: string,
  t: DailyTargets,
  source: "computed" | "user",
): TargetsInsert {
  return {
    user_id: userId,
    kcal_rest_min: t.kcalRest.min,
    kcal_rest_max: t.kcalRest.max,
    kcal_gym_min: t.kcalGym.min,
    kcal_gym_max: t.kcalGym.max,
    protein_g_min: t.proteinG.min,
    protein_g_max: t.proteinG.max,
    carbs_rest_g_min: t.carbsRestG.min,
    carbs_rest_g_max: t.carbsRestG.max,
    carbs_gym_g_min: t.carbsGymG.min,
    carbs_gym_g_max: t.carbsGymG.max,
    fat_g_min: t.fatG.min,
    fat_g_max: t.fatG.max,
    fiber_g_min: t.fiberG.min,
    fiber_g_max: t.fiberG.max,
    meals_per_day: t.mealsPerDay,
    protein_per_meal_g_min: t.proteinPerMealG.min,
    protein_per_meal_g_max: t.proteinPerMealG.max,
    source,
  };
}

export function rowToTargets(r: TargetsRow): DailyTargets {
  const range = (min: number, max: number): Range => ({ min, max });
  return {
    kcalRest: range(r.kcal_rest_min, r.kcal_rest_max),
    kcalGym: range(r.kcal_gym_min, r.kcal_gym_max),
    proteinG: range(r.protein_g_min, r.protein_g_max),
    carbsRestG: range(r.carbs_rest_g_min, r.carbs_rest_g_max),
    carbsGymG: range(r.carbs_gym_g_min, r.carbs_gym_g_max),
    fatG: range(r.fat_g_min, r.fat_g_max),
    fiberG: range(r.fiber_g_min, r.fiber_g_max),
    mealsPerDay: r.meals_per_day,
    proteinPerMealG: range(r.protein_per_meal_g_min, r.protein_per_meal_g_max),
  };
}

/** Recomputes defaults from a stored profile. Returns null if onboarding data is missing. */
export function defaultTargetsForProfile(p: ProfileRow, today = new Date()): DailyTargets | null {
  if (!p.sex || !p.birth_year || !p.height_cm || !p.weight_kg || !p.daily_steps_band) return null;
  return computeDefaultTargets({
    sex: p.sex,
    ageYears: ageFromBirthYear(p.birth_year, today),
    heightCm: Number(p.height_cm),
    weightKg: Number(p.weight_kg),
    stepsBand: p.daily_steps_band as StepsBand,
  });
}

export interface DayTargets {
  isGymDay: boolean;
  kcal: Range;
  proteinG: Range;
  carbsG: Range;
  fatG: Range;
  fiberG: Range;
}

/** Picks the gym-day or rest-day variant. Protein, fat and fiber are the same on both. */
export function targetsForDay(t: DailyTargets, isGymDay: boolean): DayTargets {
  return {
    isGymDay,
    kcal: isGymDay ? t.kcalGym : t.kcalRest,
    proteinG: t.proteinG,
    carbsG: isGymDay ? t.carbsGymG : t.carbsRestG,
    fatG: t.fatG,
    fiberG: t.fiberG,
  };
}

/** Manual override for today wins; otherwise use the usual gym weekdays. */
export function isGymDay(
  override: boolean | null | undefined,
  gymWeekdays: readonly number[],
  weekday: number,
): boolean {
  if (override === true || override === false) return override;
  return gymWeekdays.includes(weekday);
}
