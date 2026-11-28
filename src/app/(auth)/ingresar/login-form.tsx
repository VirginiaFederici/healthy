"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/i18n";
import { initialFormState } from "@/lib/forms/state";
import { login } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert kind="error">{state.message}</Alert> : null}
      <input type="hidden" name="next" value={next ?? ""} />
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
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <SubmitButton pending={pending} pendingLabel={t.auth.login.submitting}>
        {t.auth.login.submit}
      </SubmitButton>
      <Link href="/recuperar" className="text-center text-sm text-emerald-900 underline">
        {t.auth.login.forgot}
      </Link>
    </form>
  );
}
