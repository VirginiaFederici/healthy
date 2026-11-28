/**
 * Default daily targets for body recomposition at maintenance calories.
 *
 * Everything here is a pure function so it is easy to unit-test and to explain.
 * Evidence used (see docs/decisions.md D-003 .. D-006 for the plain-language version):
 *
 * - Resting energy: Mifflin-St Jeor equation (Mifflin et al., 1990), the predictive equation
 *   with the best accuracy in healthy adults in the ADA evidence review (Frankenfield et al., 2005).
 * - Daily activity on non-gym days: physical activity level (PAL) bands from the Institute of
 *   Medicine DRI report (2005: sedentary < 1.4, low active 1.4-1.59, active 1.6-1.89,
 *   very active >= 1.9), mapped from step-count bands (Tudor-Locke & Bassett, 2004).
 * - Gym session cost: net energy = (MET - 1) x kg x hours, with resistance training at
 *   5 METs (Compendium of Physical Activities, Ainsworth et al., 2011).
 * - Calories are a RANGE of +/- 5 % around the estimate: predictive equations are only accurate
 *   to roughly 10 %, so we show uncertainty instead of false precision. Weight trend over weeks
 *   (see adjustments.ts) is what corrects the estimate.
 * - Protein: 1.6-2.0 g/kg/day. 1.6 g/kg is where extra protein stops adding lean-mass gains on
 *   average (Morton et al., 2018 meta-analysis, upper CI ~2.2 g/kg); ISSN position stand
 *   (Jager et al., 2017) recommends 1.4-2.0 g/kg. Same protein on gym and rest days.
 * - Protein per meal: ~0.4 g/kg per meal over 4 meals (Schoenfeld & Aragon, 2018), which for
 *   most adults lands in the 25-35 g range from the product rules.
 * - Fat: 25-35 % of energy, inside the IOM acceptable range (20-35 %).
 * - Carbohydrates: the remainder. Total calories decide weight change, not the carb share, so we
 *   keep calories at maintenance and let carbs absorb the extra energy on gym days.
 * - Fiber: 25-35 g/day (product rule; IOM adequate intake is 14 g / 1000 kcal).
 */

export type Sex = "female" | "male";
export type StepsBand = "lt5k" | "5k_8k" | "8k_12k" | "gt12k";

export interface TargetInputs {
  sex: Sex;
  /** Full years. The equations are validated for adults only. */
  ageYears: number;
  heightCm: number;
  weightKg: number;
  stepsBand: StepsBand;
  /** Typical gym session length in minutes. */
  gymSessionMinutes?: number;
}

export interface Range {
  min: number;
  max: number;
}

export interface DailyTargets {
  kcalRest: Range;
  kcalGym: Range;
  proteinG: Range;
  carbsRestG: Range;
  carbsGymG: Range;
  fatG: Range;
  fiberG: Range;
  mealsPerDay: number;
  proteinPerMealG: Range;
}

export const MIN_AGE_YEARS = 18;
export const MAX_AGE_YEARS = 100;

/** PAL for a day without a gym session, by usual daily steps (IOM 2005 bands). */
export const REST_DAY_PAL: Record<StepsBand, number> = {
  lt5k: 1.3, // sedentary
  "5k_8k": 1.45, // low active
  "8k_12k": 1.6, // active
  gt12k: 1.75, // active, upper half
};

export const RESISTANCE_TRAINING_METS = 5;
export const DEFAULT_GYM_SESSION_MINUTES = 60;
export const KCAL_UNCERTAINTY = 0.05;
export const PROTEIN_G_PER_KG: Range = { min: 1.6, max: 2.0 };
/** Above this, studies show no extra benefit; the UI shows a gentle note. */
export const PROTEIN_G_PER_KG_NOTE_ABOVE = 2.2;
export const FAT_ENERGY_SHARE: Range = { min: 0.25, max: 0.35 };
export const FIBER_G: Range = { min: 25, max: 35 };
export const MEALS_PER_DAY = 4;
export const PROTEIN_PER_MEAL_G: Range = { min: 25, max: 35 };
/** Main meals below this get flagged with a suggestion (product rule). */
export const LOW_PROTEIN_MEAL_G = 20;

const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

export class TargetInputError extends Error {
  constructor(
    public readonly field: keyof TargetInputs,
    message: string,
  ) {
    super(message);
    this.name = "TargetInputError";
  }
}

export function ageFromBirthYear(birthYear: number, today: Date = new Date()): number {
  return today.getUTCFullYear() - birthYear;
}

/** Mifflin-St Jeor resting energy expenditure, kcal/day. */
export function restingEnergy({ sex, ageYears, heightCm, weightKg }: TargetInputs): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  return sex === "male" ? base + 5 : base - 161;
}

/** Net extra kcal of one gym session on top of the rest-day estimate. */
export function gymSessionKcal(weightKg: number, minutes = DEFAULT_GYM_SESSION_MINUTES): number {
  return (RESISTANCE_TRAINING_METS - 1) * weightKg * (minutes / 60);
}

function validate(inputs: TargetInputs): void {
  const { ageYears, heightCm, weightKg } = inputs;
  if (!Number.isFinite(ageYears) || ageYears < MIN_AGE_YEARS || ageYears > MAX_AGE_YEARS) {
    throw new TargetInputError("ageYears", `age must be ${MIN_AGE_YEARS}-${MAX_AGE_YEARS}`);
  }
  if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250) {
    throw new TargetInputError("heightCm", "height must be 100-250 cm");
  }
  if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 300) {
    throw new TargetInputError("weightKg", "weight must be 30-300 kg");
  }
  const minutes = inputs.gymSessionMinutes ?? DEFAULT_GYM_SESSION_MINUTES;
  if (!Number.isFinite(minutes) || minutes < 0 || minutes > 240) {
    throw new TargetInputError("gymSessionMinutes", "session must be 0-240 minutes");
  }
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

function kcalRange(estimate: number): Range {
  return {
    min: roundTo(estimate * (1 - KCAL_UNCERTAINTY), 10),
    max: roundTo(estimate * (1 + KCAL_UNCERTAINTY), 10),
  };
}

/** Carbs fill whatever energy protein and fat leave. More fat -> fewer carbs. */
function carbsRange(kcal: number, proteinG: number, fat: Range): Range {
  const rest = kcal - proteinG * KCAL_PER_G.protein;
  return {
    min: Math.max(0, roundTo((rest - fat.max * KCAL_PER_G.fat) / KCAL_PER_G.carbs, 5)),
    max: Math.max(0, roundTo((rest - fat.min * KCAL_PER_G.fat) / KCAL_PER_G.carbs, 5)),
  };
}

export function computeDefaultTargets(inputs: TargetInputs): DailyTargets {
  validate(inputs);

  const kcalRestEstimate = restingEnergy(inputs) * REST_DAY_PAL[inputs.stepsBand];
  const kcalGymEstimate =
    kcalRestEstimate + gymSessionKcal(inputs.weightKg, inputs.gymSessionMinutes);

  const proteinG: Range = {
    min: roundTo(inputs.weightKg * PROTEIN_G_PER_KG.min, 5),
    max: roundTo(inputs.weightKg * PROTEIN_G_PER_KG.max, 5),
  };
  const proteinMid = (proteinG.min + proteinG.max) / 2;

  // Fat grams are anchored to the rest day and kept the same on gym days,
  // so the extra gym-day energy goes to carbohydrates.
  const fatG: Range = {
    min: roundTo((kcalRestEstimate * FAT_ENERGY_SHARE.min) / KCAL_PER_G.fat, 5),
    max: roundTo((kcalRestEstimate * FAT_ENERGY_SHARE.max) / KCAL_PER_G.fat, 5),
  };

  return {
    kcalRest: kcalRange(kcalRestEstimate),
    kcalGym: kcalRange(kcalGymEstimate),
    proteinG,
    carbsRestG: carbsRange(kcalRestEstimate, proteinMid, fatG),
    carbsGymG: carbsRange(kcalGymEstimate, proteinMid, fatG),
    fatG,
    fiberG: { ...FIBER_G },
    mealsPerDay: MEALS_PER_DAY,
    proteinPerMealG: { ...PROTEIN_PER_MEAL_G },
  };
}

/** True when the user's protein target goes past what studies show any extra benefit for. */
export function proteinAboveEvidence(proteinGMax: number, weightKg: number): boolean {
  return proteinGMax / weightKg > PROTEIN_G_PER_KG_NOTE_ABOVE;
}
