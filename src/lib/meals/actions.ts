"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOnboardedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";
import { saveMealSchema, type SaveMealInput } from "./schema";

export type SaveMealResult = { ok: true } | { ok: false; error: "invalid" | "server_error" };

/** Saves the reviewed meal. The AI's original answer stays untouched in ai_estimates. */
export async function saveMeal(input: SaveMealInput): Promise<SaveMealResult> {
  const { user, profile } = await requireOnboardedUser();
  const parsed = saveMealSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const m = parsed.data;
  const supabase = await createClient();

  // Linked photo/estimate must be the user's own (RLS hides other users' rows).
  if (m.photo_id) {
    const { data } = await supabase.from("photos").select("id").eq("id", m.photo_id).maybeSingle();
    if (!data) return { ok: false, error: "invalid" };
  }
  if (m.ai_estimate_id) {
    const { data } = await supabase
      .from("ai_estimates")
      .select("id")
      .eq("id", m.ai_estimate_id)
      .maybeSingle();
    if (!data) return { ok: false, error: "invalid" };
  }

  const now = new Date();
  const { data: meal, error: mealError } = await supabase
    .from("meals")
    .insert({
      user_id: user.id,
      eaten_at: now.toISOString(),
      local_date: localDate(now, profile.timezone),
      meal_type: m.meal_type,
      note: m.note,
      photo_id: m.photo_id,
      ai_estimate_id: m.ai_estimate_id,
    })
    .select("id")
    .single();
  if (mealError || !meal) return { ok: false, error: "server_error" };

  const { error: itemsError } = await supabase
    .from("meal_items")
    .insert(m.items.map((item) => ({ ...item, meal_id: meal.id, user_id: user.id })));
  if (itemsError) {
    await supabase.from("meals").delete().eq("id", meal.id);
    return { ok: false, error: "server_error" };
  }

  revalidatePath("/hoy");
  return { ok: true };
}

export async function deleteMeal(formData: FormData): Promise<void> {
  const { user } = await requireOnboardedUser();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("meals").delete().eq("id", id.data).eq("user_id", user.id);
  revalidatePath("/hoy");
}
