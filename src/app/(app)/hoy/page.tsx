import type { Metadata } from "next";
import { TargetSummary } from "@/components/target-summary";
import { fmt, t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isGymDay, rowToTargets, targetsForDay } from "@/lib/targets/mapping";
import { setGymDay } from "@/lib/today/actions";
import { isoWeekday, localDate } from "@/lib/time";

export const metadata: Metadata = { title: t.today.title };

export default async function TodayPage() {
  const { user, profile } = await requireOnboardedUser();
  const today = localDate(new Date(), profile.timezone);
  const supabase = await createClient();
  const [{ data: targetsRow }, { data: activity }] = await Promise.all([
    supabase.from("targets").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("activity_days")
      .select("is_gym_day")
      .eq("user_id", user.id)
      .eq("local_date", today)
      .eq("source", "manual")
      .maybeSingle(),
  ]);
  const gym = isGymDay(activity?.is_gym_day, profile.gym_weekdays, isoWeekday(today));

  return (
    <>
      <h1 className="text-2xl font-bold">
        {profile.display_name
          ? fmt(t.today.greeting, { name: profile.display_name })
          : t.today.greetingNoName}
      </h1>

      <form action={setGymDay} className="flex flex-col gap-2">
        <p id="gym-q" className="font-medium">
          {t.today.isGymDay}
        </p>
        <div role="group" aria-labelledby="gym-q" className="grid grid-cols-2 gap-2">
          {[true, false].map((value) => (
            <button
              key={String(value)}
              type="submit"
              name="is_gym_day"
              value={String(value)}
              aria-pressed={gym === value}
              className={`min-h-11 rounded-lg border px-3 py-2 font-medium outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                gym === value
                  ? "border-emerald-800 bg-emerald-800 text-white"
                  : "border-stone-400 bg-white"
              }`}
            >
              {value ? t.today.gymDayYes : t.today.gymDayNo}
            </button>
          ))}
        </div>
      </form>

      {targetsRow ? (
        <section aria-labelledby="today-targets" className="flex flex-col gap-2">
          <h2 id="today-targets" className="text-lg font-semibold">
            {t.today.targetsForToday} · {gym ? t.targets.gymDay : t.targets.restDay}
          </h2>
          <TargetSummary targets={targetsForDay(rowToTargets(targetsRow), gym)} />
        </section>
      ) : null}

      <p className="rounded-xl border border-dashed border-stone-400 p-4 text-stone-700">
        {t.today.mealsComingSoon}
      </p>
    </>
  );
}
