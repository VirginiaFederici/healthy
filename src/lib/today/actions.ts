"use server";

import { revalidatePath } from "next/cache";
import { requireOnboardedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";

/** "¿Entrenás hoy?" toggle: stored as a manual override on today's activity row. */
export async function setGymDay(formData: FormData): Promise<void> {
  const { user, profile } = await requireOnboardedUser();
  const value = formData.get("is_gym_day");
  if (value !== "true" && value !== "false") return;
  const supabase = await createClient();
  await supabase.from("activity_days").upsert(
    {
      user_id: user.id,
      local_date: localDate(new Date(), profile.timezone),
      source: "manual",
      is_gym_day: value === "true",
    },
    { onConflict: "user_id,local_date,source" },
  );
  revalidatePath("/hoy");
}
