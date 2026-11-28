import "server-only";
import { z } from "zod";

/** Server-only env vars. Importing this from a Client Component fails the build. */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().optional(),
  /** "mock" = deterministic fake estimates (tests / local dev). Refused on Vercel production. */
  AI_PROVIDER: z.enum(["anthropic", "mock"]).default("anthropic"),
  ANTHROPIC_MODEL: z.string().min(1).default("claude-opus-5-5"),
  PHOTO_ANALYSIS_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
  IDEAS_DAILY_LIMIT: z.coerce.number().int().positive().default(20),
});

let cached: z.infer<typeof serverSchema> | undefined;

export function serverEnv() {
  cached ??= serverSchema.parse(process.env);
  return cached;
}
