"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/forms/state";
import { createClient } from "@/lib/supabase/server";
import { localDate, localNoonUtc } from "@/lib/time";
import { measurementSchema } from "./schema";

export async function saveMeasurement(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, profile } = await requireOnboardedUser();
  const values = formValues(formData);
  const today = localDate(new Date(), profile.timezone);
  const parsed = measurementSchema(today).safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const { date, weight_kg, waist_cm } = parsed.data;
  const measured_at = localNoonUtc(date, profile.timezone).toISOString();
  const rows = [
    weight_kg !== undefined ? { kind: "weight_kg" as const, value: weight_kg } : null,
    waist_cm !== undefined ? { kind: "waist_cm" as const, value: waist_cm } : null,
  ]
    .filter((r) => r !== null)
    .map((r) => ({
      ...r,
      user_id: user.id,
      measured_at,
      local_date: date,
      source: "manual" as const,
    }));

  const supabase = await createClient();
  // One manual entry per day and kind: saving the same day again replaces it.
  const { error } = await supabase
    .from("body_measurements")
    .upsert(rows, { onConflict: "user_id,kind,source,measured_at" });
  if (error) return { status: "error", message: t.app.genericError, values };

  // Keep the profile weight current so default targets follow it.
  if (weight_kg !== undefined && date === today) {
    await supabase.from("profiles").update({ weight_kg }).eq("user_id", user.id);
  }
  revalidatePath("/progreso");
  return { status: "success", message: t.progress.saved };
}

export async function deleteMeasurement(formData: FormData): Promise<void> {
  const { user } = await requireOnboardedUser();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  // RLS also restricts this to the user's own rows.
  await supabase.from("body_measurements").delete().eq("id", id.data).eq("user_id", user.id);
  revalidatePath("/progreso");
}
