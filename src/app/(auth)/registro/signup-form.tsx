"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/i18n";
import { initialFormState } from "@/lib/forms/state";
import { signup } from "../actions";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert kind="error">{state.message}</Alert> : null}
      <Field
        name="email"
        type="email"
        label={t.auth.email}
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={(state.values?.email as string) ?? ""}
        error={state.fieldErrors?.email}
      />
      <Field
        name="password"
        type="password"
        label={t.auth.password}
        autoComplete="new-password"
        hint={t.auth.passwordHint}
        required
        error={state.fieldErrors?.password}
      />
      <Field
        name="passwordConfirm"
        type="password"
        label={t.auth.passwordConfirm}
        autoComplete="new-password"
        required
        error={state.fieldErrors?.passwordConfirm}
      />
      <SubmitButton pending={pending} pendingLabel={t.auth.signup.submitting}>
        {t.auth.signup.submit}
      </SubmitButton>
    </form>
  );
}
