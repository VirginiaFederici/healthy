import { z } from "zod";

/**
 * Number field that accepts "62,5" and "62.5" (Argentine users type commas),
 * within [min, max]. The same message is used for every failure.
 */
export function decimal(message: string, min: number, max: number) {
  return z.preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      const s = v.trim().replace(",", ".");
      return s === "" ? undefined : Number(s);
    },
    z
      .number({ error: message })
      .refine((n) => Number.isFinite(n) && n >= min && n <= max, { error: message }),
  );
}

/** Same as decimal() but empty input is allowed and becomes undefined. */
export function optionalDecimal(message: string, min: number, max: number) {
  return z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    decimal(message, min, max).optional(),
  );
}
