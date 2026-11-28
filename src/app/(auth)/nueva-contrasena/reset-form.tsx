"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/i18n";
import { initialFormState } from "@/lib/forms/state";
import { updatePassword } from "../actions";

export function ResetForm() {
  const [state, action, pending] = useActionState(updatePassword, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert kind="error">{state.message}</Alert> : null}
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
      <SubmitButton pending={pending} pendingLabel={t.auth.reset.submitting}>
        {t.auth.reset.submit}
      </SubmitButton>
    </form>
  );
}
