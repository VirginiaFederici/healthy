"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/i18n";
import { initialFormState } from "@/lib/forms/state";
import { saveTargets } from "@/lib/targets/actions";
import type { TargetsRow } from "@/lib/targets/mapping";

type Key = Exclude<keyof TargetsRow, "user_id" | "source" | "updated_at">;

function RangeFields({
  legend,
  unit,
  minKey,
  maxKey,
  explain,
  value,
  error,
}: {
  legend: string;
  unit: string;
  minKey: Key;
  maxKey: Key;
  explain?: string;
  value: (k: Key) => string;
  error: (k: Key) => string | undefined;
}) {
  return (
    <fieldset className="flex flex-col gap-2 rounded-xl border border-stone-300 bg-white p-4">
      <legend className="px-1 font-semibold">
        {legend} ({unit})
      </legend>
      {explain ? <p className="text-sm text-stone-600">{explain}</p> : null}
      <div className="grid grid-cols-2 gap-3">
        <Field
          name={minKey}
          label={t.targets.min}
          inputMode="numeric"
          defaultValue={value(minKey)}
          error={error(minKey)}
        />
        <Field
          name={maxKey}
          label={t.targets.max}
          inputMode="numeric"
          defaultValue={value(maxKey)}
          error={error(maxKey)}
        />
      </div>
    </fieldset>
  );
}

export function TargetsForm({ row, proteinHigh }: { row: TargetsRow; proteinHigh: boolean }) {
  const [state, action, pending] = useActionState(saveTargets, initialFormState);
  const value = (k: Key) => String(state.values?.[k] ?? row[k]);
  const error = (k: Key) => state.fieldErrors?.[k];
  const g = t.targets.unitG;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? (
        <Alert kind={state.status === "success" ? "success" : "error"}>{state.message}</Alert>
      ) : null}

      <h2 className="text-lg font-semibold">{t.targets.restDay}</h2>
      <RangeFields
        legend={t.targets.kcal}
        unit={t.targets.unitKcal}
        minKey="kcal_rest_min"
        maxKey="kcal_rest_max"
        explain={t.targets.explainKcal}
        value={value}
        error={error}
      />
      <RangeFields
        legend={t.targets.carbs}
        unit={g}
        minKey="carbs_rest_g_min"
        maxKey="carbs_rest_g_max"
        explain={t.targets.explainCarbs}
        value={value}
        error={error}
      />

      <h2 className="text-lg font-semibold">{t.targets.gymDay}</h2>
      <RangeFields
        legend={t.targets.kcal}
        unit={t.targets.unitKcal}
        minKey="kcal_gym_min"
        maxKey="kcal_gym_max"
        value={value}
        error={error}
      />
      <RangeFields
        legend={t.targets.carbs}
        unit={g}
        minKey="carbs_gym_g_min"
        maxKey="carbs_gym_g_max"
        value={value}
        error={error}
      />

      <h2 className="text-lg font-semibold">
        {t.targets.restDay} y {t.targets.gymDay.toLowerCase()}
      </h2>
      <RangeFields
        legend={t.targets.protein}
        unit={g}
        minKey="protein_g_min"
        maxKey="protein_g_max"
        explain={t.targets.explainProtein}
        value={value}
        error={error}
      />
      {proteinHigh ? <Alert kind="info">{t.targets.proteinHighNote}</Alert> : null}
      <RangeFields
        legend={t.targets.fat}
        unit={g}
        minKey="fat_g_min"
        maxKey="fat_g_max"
        explain={t.targets.explainFat}
        value={value}
        error={error}
      />
      <RangeFields
        legend={t.targets.fiber}
        unit={g}
        minKey="fiber_g_min"
        maxKey="fiber_g_max"
        value={value}
        error={error}
      />
      <RangeFields
        legend={t.targets.proteinPerMeal}
        unit={g}
        minKey="protein_per_meal_g_min"
        maxKey="protein_per_meal_g_max"
        value={value}
        error={error}
      />
      <Field
        name="meals_per_day"
        label={t.targets.mealsPerDay}
        inputMode="numeric"
        defaultValue={value("meals_per_day")}
        error={error("meals_per_day")}
      />

      <SubmitButton pending={pending} pendingLabel={t.app.saving}>
        {t.app.save}
      </SubmitButton>
    </form>
  );
}
