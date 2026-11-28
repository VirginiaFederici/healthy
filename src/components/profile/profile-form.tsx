"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { t } from "@/i18n";
import { initialFormState } from "@/lib/forms/state";
import { saveProfile } from "@/lib/profile/actions";
import { TIMEZONES } from "@/lib/time";

export interface ProfileDefaults {
  display_name?: string | null;
  birth_year?: number | null;
  sex?: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  gym_weekdays?: number[];
  other_training_weekdays?: number[];
  daily_steps_band?: string | null;
  meatless_weekdays?: number[];
  liked_foods?: string[];
  disliked_foods?: string[];
  cooking_ability?: string;
  timezone?: string;
}

const o = t.onboarding;
const weekdayOptions = t.weekdays.short.map((label, i) => ({
  value: String(i + 1),
  label: (
    <abbr title={t.weekdays.long[i]} className="no-underline">
      {label}
    </abbr>
  ),
}));

function str(v: unknown): string {
  return v === null || v === undefined ? "" : String(v);
}

export function ProfileForm({
  defaults,
  submitLabel,
}: {
  defaults: ProfileDefaults;
  submitLabel: string;
}) {
  const [state, action, pending] = useActionState(saveProfile, initialFormState);
  // After a failed submit, show what the user typed rather than the stored values.
  const v = (key: keyof ProfileDefaults): string =>
    state.values
      ? str(state.values[key])
      : Array.isArray(defaults[key])
        ? (defaults[key] as string[]).join(", ")
        : str(defaults[key]);
  const list = (key: keyof ProfileDefaults): string[] => {
    if (state.values) {
      const raw = state.values[key];
      return raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
    }
    return ((defaults[key] as number[] | undefined) ?? []).map(String);
  };
  const err = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-8" noValidate>
      {state.message ? <Alert kind="error">{state.message}</Alert> : null}

      <section aria-labelledby="sec-body" className="flex flex-col gap-4">
        <h2 id="sec-body" className="text-lg font-semibold">
          {o.sections.body}
        </h2>
        <Field
          name="display_name"
          label={
            <>
              {o.displayName} <span className="font-normal text-stone-600">({t.app.optional})</span>
            </>
          }
          autoComplete="given-name"
          maxLength={60}
          defaultValue={v("display_name")}
        />
        <Field
          name="birth_year"
          label={o.birthYear}
          hint={o.birthYearHint}
          inputMode="numeric"
          maxLength={4}
          autoComplete="bday-year"
          required
          defaultValue={v("birth_year")}
          error={err.birth_year}
        />
        <ChoiceGroup
          name="sex"
          type="radio"
          legend={o.sex}
          hint={o.sexHint}
          options={[
            { value: "female", label: o.sexOptions.female },
            { value: "male", label: o.sexOptions.male },
          ]}
          defaultValue={v("sex")}
          error={err.sex}
        />
        <Field
          name="height_cm"
          label={o.heightCm}
          hint={o.heightHint}
          inputMode="decimal"
          required
          defaultValue={v("height_cm")}
          error={err.height_cm}
        />
        <Field
          name="weight_kg"
          label={o.weightKg}
          hint={o.weightHint}
          inputMode="decimal"
          required
          defaultValue={v("weight_kg")}
          error={err.weight_kg}
        />
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{o.pregnancyNote}</p>
      </section>

      <section aria-labelledby="sec-training" className="flex flex-col gap-4">
        <h2 id="sec-training" className="text-lg font-semibold">
          {o.sections.training}
        </h2>
        <ChoiceGroup
          name="gym_weekdays"
          type="checkbox"
          compact
          legend={o.gymWeekdays}
          options={weekdayOptions}
          defaultValue={list("gym_weekdays")}
          error={err.gym_weekdays}
        />
        <ChoiceGroup
          name="other_training_weekdays"
          type="checkbox"
          compact
          legend={o.otherTrainingWeekdays}
          options={weekdayOptions}
          defaultValue={list("other_training_weekdays")}
        />
        <ChoiceGroup
          name="daily_steps_band"
          type="radio"
          legend={o.stepsBand}
          options={(Object.keys(o.stepsOptions) as Array<keyof typeof o.stepsOptions>).map((k) => ({
            value: k,
            label: o.stepsOptions[k],
          }))}
          defaultValue={v("daily_steps_band")}
          error={err.daily_steps_band}
        />
      </section>

      <section aria-labelledby="sec-food" className="flex flex-col gap-4">
        <h2 id="sec-food" className="text-lg font-semibold">
          {o.sections.food}
        </h2>
        <ChoiceGroup
          name="meatless_weekdays"
          type="checkbox"
          compact
          legend={o.meatlessWeekdays}
          options={weekdayOptions}
          defaultValue={list("meatless_weekdays")}
        />
        <Field
          name="liked_foods"
          label={o.likedFoods}
          hint={o.foodsHint}
          defaultValue={v("liked_foods")}
        />
        <Field
          name="disliked_foods"
          label={o.dislikedFoods}
          hint={o.foodsHint}
          defaultValue={v("disliked_foods")}
        />
        <ChoiceGroup
          name="cooking_ability"
          type="radio"
          legend={o.cookingAbility}
          options={(Object.keys(o.cookingOptions) as Array<keyof typeof o.cookingOptions>).map(
            (k) => ({ value: k, label: o.cookingOptions[k] }),
          )}
          defaultValue={v("cooking_ability") || "no_cocino"}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="field-timezone" className="text-sm font-medium text-stone-800">
            {o.timezone}
          </label>
          <select
            id="field-timezone"
            name="timezone"
            defaultValue={v("timezone") || TIMEZONES[0]}
            className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 py-2 text-base"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
      </section>

      <SubmitButton pending={pending} pendingLabel={o.submitting}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
