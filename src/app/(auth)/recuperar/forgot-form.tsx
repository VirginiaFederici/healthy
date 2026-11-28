"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/i18n";
import { initialFormState } from "@/lib/forms/state";
import { requestPasswordReset } from "../actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initialFormState);
  if (state.status === "success") return <Alert kind="success">{state.message}</Alert>;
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
      <SubmitButton pending={pending} pendingLabel={t.auth.forgot.submitting}>
        {t.auth.forgot.submit}
      </SubmitButton>
    </form>
  );
}
