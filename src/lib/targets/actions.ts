"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { t } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/forms/state";
import { createClient } from "@/lib/supabase/server";
import { defaultTargetsForProfile, targetsToRow } from "./mapping";
import { targetsFormSchema } from "./schema";

export async function saveTargets(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = formValues(formData);
  const parsed = targetsFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: t.app.validationError,
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
      values,
    };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("targets")
    .upsert({ user_id: user.id, ...parsed.data, source: "user" });
  if (error) return { status: "error", message: t.app.genericError, values };
  revalidatePath("/", "layout");
  return { status: "success", message: t.targets.saved };
}

export async function resetTargets(): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  const computed = profile ? defaultTargetsForProfile(profile) : null;
  if (computed) {
    await supabase.from("targets").upsert(targetsToRow(user.id, computed, "computed"));
  }
  revalidatePath("/", "layout");
  redirect("/objetivos");
}
