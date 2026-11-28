"use server";

import { redirect } from "next/navigation";
import { t } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/forms/state";
import { profileFormToObject, profileSchema } from "@/lib/profile/schema";
import { createClient } from "@/lib/supabase/server";
import { computeDefaultTargets, ageFromBirthYear } from "@/lib/nutrition/targets";
import { targetsToRow } from "@/lib/targets/mapping";
import { localDate, localNoonUtc } from "@/lib/time";

/** Used by both onboarding (first time) and "Editar mis datos". */
export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = formValues(formData);
  const parsed = profileSchema().safeParse(profileFormToObject(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: t.app.validationError,
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
      values,
    };
  }
  const p = parsed.data;
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("profiles")
    .select("onboarding_completed_at, weight_kg")
    .eq("user_id", user.id)
    .maybeSingle();
  const firstTime = !existing?.onboarding_completed_at;

  const { error: profileError } = await supabase.from("profiles").upsert({
    user_id: user.id,
    ...p,
    onboarding_completed_at: existing?.onboarding_completed_at ?? new Date().toISOString(),
  });
  if (profileError) return { status: "error", message: t.app.genericError, values };

  // Recompute default targets unless the user has edited their own.
  const { data: currentTargets } = await supabase
    .from("targets")
    .select("source")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!currentTargets || currentTargets.source === "computed") {
    const computed = computeDefaultTargets({
      sex: p.sex,
      ageYears: ageFromBirthYear(p.birth_year),
      heightCm: p.height_cm,
      weightKg: p.weight_kg,
      stepsBand: p.daily_steps_band,
    });
    const { error } = await supabase
      .from("targets")
      .upsert(targetsToRow(user.id, computed, "computed"));
    if (error) return { status: "error", message: t.app.genericError, values };
  }

  // Record the weight as a measurement (first time, or when it changed).
  if (firstTime || Number(existing?.weight_kg) !== p.weight_kg) {
    const today = localDate(new Date(), p.timezone);
    await supabase.from("body_measurements").upsert(
      {
        user_id: user.id,
        kind: "weight_kg",
        value: p.weight_kg,
        measured_at: localNoonUtc(today, p.timezone).toISOString(),
        local_date: today,
        source: "manual",
      },
      { onConflict: "user_id,kind,source,measured_at" },
    );
  }

  redirect(firstTime ? "/objetivos?bienvenida=1" : "/ajustes?guardado=perfil");
}
