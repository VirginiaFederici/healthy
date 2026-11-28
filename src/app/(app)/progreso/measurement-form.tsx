"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/i18n";
import { initialFormState } from "@/lib/forms/state";
import { saveMeasurement } from "@/lib/progress/actions";

export function MeasurementForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(saveMeasurement, initialFormState);
  const f = t.progress.form;
  const v = (k: string) => (state.status === "error" ? String(state.values?.[k] ?? "") : "");
  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-xl border border-stone-300 bg-white p-4"
      noValidate
    >
      <h2 className="text-lg font-semibold">{f.title}</h2>
      {state.message ? (
        <Alert kind={state.status === "success" ? "success" : "error"}>{state.message}</Alert>
      ) : null}
      <Field
        name="date"
        type="date"
        label={f.date}
        max={today}
        defaultValue={v("date") || today}
        error={state.fieldErrors?.date}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          name="weight_kg"
          label={f.weight}
          inputMode="decimal"
          defaultValue={v("weight_kg")}
          error={state.fieldErrors?.weight_kg}
        />
        <Field
          name="waist_cm"
          label={f.waist}
          inputMode="decimal"
          defaultValue={v("waist_cm")}
          error={state.fieldErrors?.waist_cm}
        />
      </div>
      <SubmitButton pending={pending} pendingLabel={t.app.saving}>
        {f.submit}
      </SubmitButton>
    </form>
  );
}
