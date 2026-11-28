import { z } from "zod";
import { t } from "@/i18n";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: t.auth.errors.emailInvalid }));

/** Mirrors the Supabase Auth policy: >= 8 chars, letters and digits. */
export const password = z
  .string()
  .min(8, { error: t.auth.errors.passwordWeak })
  .max(72, { error: t.auth.errors.passwordWeak })
  .regex(/[A-Za-z]/, { error: t.auth.errors.passwordWeak })
  .regex(/\d/, { error: t.auth.errors.passwordWeak });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: t.auth.errors.passwordWeak }),
  next: z.string().optional(),
});

export const signupSchema = z
  .object({ email, password, passwordConfirm: z.string() })
  .refine((v) => v.password === v.passwordConfirm, {
    path: ["passwordConfirm"],
    error: t.auth.signup.passwordsDontMatch,
  });

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password, passwordConfirm: z.string() })
  .refine((v) => v.password === v.passwordConfirm, {
    path: ["passwordConfirm"],
    error: t.auth.signup.passwordsDontMatch,
  });
