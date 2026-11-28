import type { EstimateInput, EstimateResult } from "./meal-estimate";

/**
 * Deterministic stand-in for Claude, used by e2e tests and local development without an API key.
 * Never used on the production Vercel deployment (see getEstimator()).
 * Put "no-comida" in the note to simulate a non-food photo, "falla" for an AI error.
 */
export async function mockEstimateMeal(input: EstimateInput): Promise<EstimateResult> {
  const usage = {
    input_tokens: 1500,
    output_tokens: 400,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
  };
  const model = "mock";
  if (input.note?.includes("falla")) {
    return { status: "error", model, usage: null, reason: "mock_error", retryable: true };
  }
  if (input.note?.includes("no-comida")) {
    return {
      status: "not_food",
      model,
      usage,
      estimate: {
        is_food: false,
        items: [],
        confidence: "baja",
        accuracy_questions: [],
        message: "No encontré comida en esta foto. Probá con otra o cargala a mano.",
      },
    };
  }
  return {
    status: "ok",
    model,
    usage,
    estimate: {
      is_food: true,
      confidence: "media",
      accuracy_questions: ["¿El pollo tenía aceite o manteca?"],
      message: "Pollo con arroz y ensalada.",
      items: [
        {
          name: "pechuga de pollo grillada",
          portion_amount: 1,
          portion_unit: "palm",
          grams_low: 100,
          grams_high: 130,
          kcal_low: 165,
          kcal_high: 215,
          protein_g_low: 31,
          protein_g_high: 40,
          carbs_g_low: 0,
          carbs_g_high: 0,
          fat_g_low: 3.6,
          fat_g_high: 6,
          fiber_g_low: 0,
          fiber_g_high: 0,
          b12_rich: true,
        },
        {
          name: "arroz blanco",
          portion_amount: 1,
          portion_unit: "fist",
          grams_low: 140,
          grams_high: 180,
          kcal_low: 180,
          kcal_high: 235,
          protein_g_low: 3.8,
          protein_g_high: 4.9,
          carbs_g_low: 39,
          carbs_g_high: 51,
          fat_g_low: 0.4,
          fat_g_high: 0.6,
          fiber_g_low: 0.6,
          fiber_g_high: 0.9,
          b12_rich: false,
        },
        {
          name: "ensalada de lechuga y tomate",
          portion_amount: 1,
          portion_unit: "fist",
          grams_low: 80,
          grams_high: 120,
          kcal_low: 15,
          kcal_high: 25,
          protein_g_low: 0.8,
          protein_g_high: 1.2,
          carbs_g_low: 3,
          carbs_g_high: 4.5,
          fat_g_low: 0.2,
          fat_g_high: 0.3,
          fiber_g_low: 1.2,
          fiber_g_high: 1.8,
          b12_rich: false,
        },
      ],
    },
  };
}
