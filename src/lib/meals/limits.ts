import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type Feature = Database["public"]["Enums"]["ai_feature"];

/** AI calls used today (user's local date). Read with the secret key: users can't edit ai_usage. */
export async function aiCallsToday(userId: string, feature: Feature, localDate: string) {
  const { count, error } = await createAdminClient()
    .from("ai_usage")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("feature", feature)
    .eq("local_date", localDate);
  if (error) throw error;
  return count ?? 0;
}

export function remaining(limit: number, used: number) {
  return Math.max(0, limit - used);
}
