import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { serverEnv } from "@/lib/env.server";
import { estimateMeal, type EstimateInput, type EstimateResult } from "./meal-estimate";
import { mockEstimateMeal } from "./mock";

export type Estimator = (input: EstimateInput) => Promise<EstimateResult>;

let client: Anthropic | undefined;

/**
 * Real Claude estimator, or the deterministic mock when AI_PROVIDER=mock (tests, local dev
 * without a key). The mock is refused on Vercel production so real users never get fake data.
 */
export function getEstimator(): Estimator {
  const env = serverEnv();
  if (env.AI_PROVIDER === "mock") {
    if (process.env.VERCEL_ENV === "production") {
      throw new Error("AI_PROVIDER=mock is not allowed in production");
    }
    return mockEstimateMeal;
  }
  if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 55_000, maxRetries: 1 });
  const c = client;
  return (input) => estimateMeal(c, env.ANTHROPIC_MODEL, input);
}
