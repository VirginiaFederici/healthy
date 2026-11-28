"use server";

import { redirect } from "next/navigation";
import { t } from "@/i18n";
import { publicEnv } from "@/lib/env";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/forms/state";
import { forgotSchema, loginSchema, resetSchema, signupSchema } from "@/lib/forms/auth-schemas";
import { HOME_PATH, LOGIN_PATH, ONBOARDING_PATH, safeNextPath } from "@/lib/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const SECRET_FIELDS = ["password", "passwordConfirm"] as const;

/** Maps Supabase Auth error codes to friendly Spanish messages. Never echo raw errors. */
function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return t.auth.login.invalidCredentials;
    case "email_not_confirmed":
      return t.auth.login.emailNotConfirmed;
    case "weak_password":
      return t.auth.errors.passwordWeak;
    case "same_password":
      return t.auth.reset.samePassword;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return t.auth.errors.rateLimited;
    default:
      return t.app.genericError;
  }
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, SECRET_FIELDS);
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { status: "error", message: authErrorMessage(error.code), values };

  redirect(safeNextPath(parsed.data.next, HOME_PATH));
}

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, SECRET_FIELDS);
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const { email, password } = parsed.data;

  // Phase 1 is invite-only. The database enforces it too (trigger on auth.users);
  // this check only exists to show a friendly message.
  const { data: allowed, error: allowError } = await createAdminClient().rpc("is_signup_allowed", {
    p_email: email,
  });
  if (allowError) return { status: "error", message: t.app.genericError, values };
  if (!allowed) return { status: "error", message: t.auth.signup.notAllowed, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${publicEnv.NEXT_PUBLIC_SITE_URL}${ONBOARDING_PATH}` },
  });
  // Supabase does not reveal whether the email already exists; neither do we.
  if (error) return { status: "error", message: authErrorMessage(error.code), values };

  redirect(`/registro/revisa-tu-email?email=${encodeURIComponent(email)}`);
}

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = forgotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv.NEXT_PUBLIC_SITE_URL}/nueva-contrasena`,
  });
  if (error?.code === "over_email_send_rate_limit") {
    return { status: "error", message: t.auth.errors.rateLimited, values };
  }
  // Same answer whether or not the account exists.
  return { status: "success", message: t.auth.forgot.sent };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect(`${LOGIN_PATH}?error=link`);

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", message: authErrorMessage(error.code) };

  redirect(HOME_PATH);
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(LOGIN_PATH);
}
