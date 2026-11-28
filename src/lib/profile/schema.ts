import { z } from "zod";
import { t } from "@/i18n";
import { MAX_AGE_YEARS, MIN_AGE_YEARS } from "@/lib/nutrition/targets";
import { decimal } from "@/lib/forms/decimal";
import { DEFAULT_TIMEZONE, isValidTimeZone } from "@/lib/time";

const e = t.onboarding.errors;

const weekdays = z
  .array(z.coerce.number().int().min(1).max(7))
  .transform((d) => [...new Set(d)].sort((a, b) => a - b));

/** "pollo, yogur ,, banana" -> ["pollo", "yogur", "banana"] (max 30 items, 40 chars each). */
const foodList = z
  .string()
  .max(1000)
  .transform((s) =>
    [
      ...new Set(
        s
          .split(",")
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean),
      ),
    ]
      .map((x) => x.slice(0, 40))
      .slice(0, 30),
  );

export function profileSchema(today: Date = new Date()) {
  const year = today.getUTCFullYear();
  return z.object({
    display_name: z
      .string()
      .trim()
      .max(60)
      .transform((s) => s || null),
    // Format first ("12/07/91" -> "write only the year"), then the age rule.
    birth_year: z
      .string({ error: e.birthYear })
      .trim()
      .regex(/^\d{4}$/, { error: e.birthYear })
      .transform(Number)
      .refine((y) => y >= year - MAX_AGE_YEARS && y <= year, { error: e.birthYear })
      .refine((y) => y <= year - MIN_AGE_YEARS, { error: e.underAge }),
    sex: z.enum(["female", "male"], { error: e.sex }),
    height_cm: decimal(e.heightCm, 100, 250),
    weight_kg: decimal(e.weightKg, 30, 300),
    gym_weekdays: weekdays,
    other_training_weekdays: weekdays,
    daily_steps_band: z.enum(["lt5k", "5k_8k", "8k_12k", "gt12k"], { error: e.stepsBand }),
    meatless_weekdays: weekdays,
    liked_foods: foodList,
    disliked_foods: foodList,
    cooking_ability: z.enum(["no_cocino", "basico", "cocino"]).default("no_cocino"),
    timezone: z.string().default(DEFAULT_TIMEZONE).refine(isValidTimeZone).catch(DEFAULT_TIMEZONE),
  });
}

export type ProfileInput = z.infer<ReturnType<typeof profileSchema>>;

const ARRAY_FIELDS = ["gym_weekdays", "other_training_weekdays", "meatless_weekdays"] as const;

/** FormData -> plain object, keeping multi-value checkbox fields as arrays. */
export function profileFormToObject(formData: FormData): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    obj[key] = (ARRAY_FIELDS as readonly string[]).includes(key)
      ? formData.getAll(key)
      : formData.get(key);
  }
  for (const key of ARRAY_FIELDS) obj[key] ??= [];
  for (const key of ["display_name", "liked_foods", "disliked_foods"]) obj[key] ??= "";
  return obj;
}
