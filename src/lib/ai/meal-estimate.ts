import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  aiMealEstimateSchema,
  EstimateValidationError,
  postProcessEstimate,
  type AiMealEstimate,
} from "./meal-schema";
import { MEAL_ESTIMATE_SYSTEM_PROMPT, mealEstimateUserText } from "./meal-prompt";

export type ImageMediaType = "image/jpeg" | "image/webp";

export interface EstimateInput {
  imageBase64: string;
  mediaType: ImageMediaType;
  note: string | null;
}

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
}

export type EstimateResult =
  | { status: "ok"; estimate: AiMealEstimate; model: string; usage: TokenUsage }
  | { status: "not_food"; estimate: AiMealEstimate; model: string; usage: TokenUsage }
  | { status: "invalid_output"; model: string; usage: TokenUsage | null; reason: string }
  | { status: "error"; model: string; usage: null; reason: string; retryable: boolean };

/** Minimal surface of the SDK we use, so tests can pass a fake. */
export type EstimateClient = Pick<Anthropic, "beta">;

export function buildEstimateRequest(model: string, input: EstimateInput) {
  return {
    model,
    max_tokens: 16000,
    // Opus 5.5 always thinks; effort is the depth control (its default is medium).
    output_config: { effort: "medium" as const, format: betaZodOutputFormat(aiMealEstimateSchema) },
    // If a safety classifier declines, the API retries on a fallback model in the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default" as const,
    system: MEAL_ESTIMATE_SYSTEM_PROMPT,
    messages: [
      {
        role: "user" as const,
        content: [
          {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: input.mediaType,
              data: input.imageBase64,
            },
          },
          { type: "text" as const, text: mealEstimateUserText(input.note) },
        ],
      },
    ],
  };
}

function toUsage(u: {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}): TokenUsage {
  return {
    input_tokens: u.input_tokens,
    output_tokens: u.output_tokens,
    cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
    cache_creation_input_tokens: u.cache_creation_input_tokens ?? 0,
  };
}

export async function estimateMeal(
  client: EstimateClient,
  model: string,
  input: EstimateInput,
): Promise<EstimateResult> {
  let response;
  try {
    response = await client.beta.messages.parse(buildEstimateRequest(model, input));
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return { status: "error", model, usage: null, reason: "rate_limited", retryable: true };
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return { status: "error", model, usage: null, reason: "connection", retryable: true };
    }
    if (error instanceof Anthropic.APIError) {
      const retryable = error.status === undefined || error.status >= 500;
      return { status: "error", model, usage: null, reason: `api_${error.status}`, retryable };
    }
    // Output that doesn't match the schema makes the SDK parser throw.
    return { status: "invalid_output", model, usage: null, reason: "parse_failed" };
  }

  const usage = toUsage(response.usage);
  const servedBy = response.model;
  if (response.stop_reason === "refusal") {
    return { status: "invalid_output", model: servedBy, usage, reason: "refusal" };
  }
  if (response.stop_reason === "max_tokens") {
    return { status: "invalid_output", model: servedBy, usage, reason: "max_tokens" };
  }
  if (!response.parsed_output) {
    return { status: "invalid_output", model: servedBy, usage, reason: "no_output" };
  }
  try {
    const estimate = postProcessEstimate(response.parsed_output);
    return { status: estimate.is_food ? "ok" : "not_food", estimate, model: servedBy, usage };
  } catch (error) {
    if (error instanceof EstimateValidationError) {
      return { status: "invalid_output", model: servedBy, usage, reason: error.message };
    }
    throw error;
  }
}
