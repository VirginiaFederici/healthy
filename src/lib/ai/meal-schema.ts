import { z } from "zod";

/**
 * Shape Claude must return for a meal photo (structured outputs). Kept to plain types:
 * the API does not support numeric/length constraints, so those are checked afterwards in
 * `postProcessEstimate` with our own, stricter rules.
 */
export const PORTION_UNITS = [
  "palm",
  "fist",
  "cupped_hand",
  "thumb",
  "pot",
  "unit",
  "gram",
] as const;
export type PortionUnit = (typeof PORTION_UNITS)[number];

export const aiMealItemSchema = z.object({
  name: z.string().describe("Food name in Rioplatense Spanish, e.g. 'pechuga de pollo grillada'"),
  portion_amount: z.number().describe("How many hand-portion units, e.g. 1.5"),
  portion_unit: z.enum(PORTION_UNITS),
  grams_low: z.number(),
  grams_high: z.number(),
  kcal_low: z.number(),
  kcal_high: z.number(),
  protein_g_low: z.number(),
  protein_g_high: z.number(),
  carbs_g_low: z.number(),
  carbs_g_high: z.number(),
  fat_g_low: z.number(),
  fat_g_high: z.number(),
  fiber_g_low: z.number(),
  fiber_g_high: z.number(),
  b12_rich: z.boolean().describe("True for meat, fish, seafood, eggs or dairy"),
});

export const aiMealEstimateSchema = z.object({
  is_food: z.boolean(),
  items: z.array(aiMealItemSchema),
  confidence: z.enum(["alta", "media", "baja"]),
  accuracy_questions: z
    .array(z.string())
    .describe("Short questions in Rioplatense Spanish that would make the estimate more accurate"),
  message: z.string().describe("One short sentence for the user in Rioplatense Spanish"),
});

export type AiMealEstimate = z.infer<typeof aiMealEstimateSchema>;
export type AiMealItem = z.infer<typeof aiMealItemSchema>;

/** App-level limits applied after the model answers. */
export const ESTIMATE_LIMITS = {
  maxItems: 15,
  maxQuestions: 3,
  maxNameLength: 120,
  maxMessageLength: 300,
  maxPortionAmount: 20,
  maxGramsPerItem: 2000,
  maxKcalPerItem: 3000,
  maxMacroGPerItem: 300,
} as const;

const MACROS = ["grams", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"] as const;

export class EstimateValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EstimateValidationError";
  }
}

/**
 * Cleans a model answer: trims text, fixes reversed ranges, and rejects implausible numbers
 * instead of passing them to the user. Throws EstimateValidationError when unusable.
 */
export function postProcessEstimate(raw: AiMealEstimate): AiMealEstimate {
  const L = ESTIMATE_LIMITS;
  if (!raw.is_food) {
    return {
      ...raw,
      items: [],
      accuracy_questions: [],
      message: raw.message.trim().slice(0, L.maxMessageLength),
    };
  }
  if (raw.items.length === 0) throw new EstimateValidationError("food without items");
  if (raw.items.length > L.maxItems) throw new EstimateValidationError("too many items");

  const items = raw.items.map((item) => {
    const name = item.name.trim().slice(0, L.maxNameLength);
    if (!name) throw new EstimateValidationError("empty item name");
    if (!(item.portion_amount > 0 && item.portion_amount <= L.maxPortionAmount)) {
      throw new EstimateValidationError("portion amount out of range");
    }
    const out: AiMealItem = { ...item, name };
    for (const m of MACROS) {
      let low = out[`${m}_low`];
      let high = out[`${m}_high`];
      if (!Number.isFinite(low) || !Number.isFinite(high) || low < 0 || high < 0) {
        throw new EstimateValidationError(`${m} not a non-negative number`);
      }
      if (low > high) [low, high] = [high, low];
      const max =
        m === "grams" ? L.maxGramsPerItem : m === "kcal" ? L.maxKcalPerItem : L.maxMacroGPerItem;
      if (high > max) throw new EstimateValidationError(`${m} implausibly high`);
      out[`${m}_low`] = Math.round(low * 10) / 10;
      out[`${m}_high`] = Math.round(high * 10) / 10;
    }
    return out;
  });

  return {
    ...raw,
    items,
    accuracy_questions: raw.accuracy_questions
      .map((q) => q.trim().slice(0, 160))
      .filter(Boolean)
      .slice(0, L.maxQuestions),
    message: raw.message.trim().slice(0, L.maxMessageLength),
  };
}
