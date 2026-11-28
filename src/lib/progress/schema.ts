import { z } from "zod";
import { t } from "@/i18n";
import { optionalDecimal } from "@/lib/forms/decimal";
import { isIsoDate } from "@/lib/time";

const f = t.progress.form;

/** `today` is the user's local date ('YYYY-MM-DD'); future dates are rejected. */
export function measurementSchema(today: string) {
  return z
    .object({
      date: z
        .string()
        .refine(isIsoDate, { error: f.futureDate })
        .refine((d) => d <= today, { error: f.futureDate }),
      weight_kg: optionalDecimal(f.weightRange, 30, 300),
      waist_cm: optionalDecimal(f.waistRange, 40, 200),
    })
    .refine((v) => v.weight_kg !== undefined || v.waist_cm !== undefined, {
      path: ["weight_kg"],
      error: f.needOne,
    });
}
