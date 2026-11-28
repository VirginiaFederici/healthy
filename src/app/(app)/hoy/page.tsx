import type { Metadata } from "next";
import Link from "next/link";
import { DayBars } from "@/components/meals/day-bars";
import { TargetSummary } from "@/components/target-summary";
import { Alert } from "@/components/ui/alert";
import { fmt, formatNumber, t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";
import { deleteMeal } from "@/lib/meals/actions";
import type { MealType } from "@/lib/meals/schema";
import { isLowProteinMainMeal, midpoints, totalsOf } from "@/lib/meals/totals";
import { portionLabel } from "@/lib/nutrition/portions";
import { createClient } from "@/lib/supabase/server";
import { isGymDay, rowToTargets, targetsForDay } from "@/lib/targets/mapping";
import { setGymDay } from "@/lib/today/actions";
import { isoWeekday, localDate } from "@/lib/time";

export const metadata: Metadata = { title: t.today.title };

function weekStart(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (isoWeekday(today) - 1));
  return d.toISOString().slice(0, 10);
}

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ guardado?: string }>;
}) {
  const { guardado } = await searchParams;
  const { user, profile } = await requireOnboardedUser();
  const today = localDate(new Date(), profile.timezone);
  const weekday = isoWeekday(today);
  const supabase = await createClient();
  const [{ data: targetsRow }, { data: activity }, { data: meals }, { data: weekB12 }] =
    await Promise.all([
      supabase.from("targets").select("*").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("activity_days")
        .select("is_gym_day")
        .eq("user_id", user.id)
        .eq("local_date", today)
        .eq("source", "manual")
        .maybeSingle(),
      supabase
        .from("meals")
        .select("id, meal_type, eaten_at, meal_items(*)")
        .eq("user_id", user.id)
        .eq("local_date", today)
        .order("eaten_at", { ascending: true }),
      supabase
        .from("meal_items")
        .select("id, meals!inner(local_date)")
        .eq("user_id", user.id)
        .eq("b12_rich", true)
        .gte("meals.local_date", weekStart(today))
        .lte("meals.local_date", today),
    ]);
  const gym = isGymDay(activity?.is_gym_day, profile.gym_weekdays, weekday);
  const dayTargets = targetsRow ? targetsForDay(rowToTargets(targetsRow), gym) : null;
  const allItems = (meals ?? []).flatMap((meal) => meal.meal_items);
  const eaten = midpoints(totalsOf(allItems));
  const meatless = profile.meatless_weekdays.includes(weekday);
  const b12Count = weekB12?.length ?? 0;
  const g = t.targets.unitG;

  return (
    <>
      <h1 className="text-2xl font-bold">
        {profile.display_name
          ? fmt(t.today.greeting, { name: profile.display_name })
          : t.today.greetingNoName}
      </h1>
      {guardado ? <Alert kind="success">{t.today.saved}</Alert> : null}

      <div className="grid grid-cols-1 gap-2">
        <Link
          href="/comida/nueva"
          className="flex min-h-12 items-center justify-center rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
        >
          {t.today.addMeal}
        </Link>
        <Link
          href="/comida/nueva?manual=1"
          className="flex min-h-11 items-center justify-center text-emerald-900 underline"
        >
          {t.today.addManual}
        </Link>
      </div>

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

      {dayTargets ? (
        <section aria-labelledby="today-progress" className="flex flex-col gap-2">
          <h2 id="today-progress" className="text-lg font-semibold">
            {t.today.progressTitle} · {gym ? t.targets.gymDay : t.targets.restDay}
          </h2>
          <DayBars
            bars={[
              {
                label: t.targets.kcal,
                value: eaten.kcal,
                target: dayTargets.kcal,
                unit: t.targets.unitKcal,
              },
              {
                label: t.targets.protein,
                value: eaten.protein,
                target: dayTargets.proteinG,
                unit: g,
              },
              { label: t.targets.carbs, value: eaten.carbs, target: dayTargets.carbsG, unit: g },
              { label: t.targets.fat, value: eaten.fat, target: dayTargets.fatG, unit: g },
              { label: t.targets.fiber, value: eaten.fiber, target: dayTargets.fiberG, unit: g },
            ]}
          />
          <p className="text-xs text-stone-600">{t.today.progressHint}</p>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm text-emerald-900 underline">
              {t.today.targetsForToday}
            </summary>
            <TargetSummary targets={dayTargets} />
          </details>
        </section>
      ) : null}

      <section aria-labelledby="today-meals" className="flex flex-col gap-2">
        <h2 id="today-meals" className="text-lg font-semibold">
          {t.today.mealsTitle}
        </h2>
        {!meals?.length ? (
          <p className="text-stone-700">{t.today.noMeals}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {meals.map((meal) => {
              const mid = midpoints(totalsOf(meal.meal_items));
              const low = isLowProteinMainMeal(meal.meal_type as MealType, meal.meal_items);
              const name = t.meals.mealTypes[meal.meal_type as MealType];
              return (
                <li
                  key={meal.id}
                  className="flex flex-col gap-2 rounded-xl border border-stone-300 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{name}</h3>
                    <form action={deleteMeal}>
                      <input type="hidden" name="id" value={meal.id} />
                      <button
                        type="submit"
                        className="min-h-11 px-2 text-sm text-red-800 underline"
                        aria-label={fmt(t.today.deleteMeal, { meal: name })}
                      >
                        {t.app.delete}
                      </button>
                    </form>
                  </div>
                  <ul className="text-sm text-stone-800">
                    {meal.meal_items.map((item) => (
                      <li key={item.id}>
                        {item.name} · {portionLabel(Number(item.portion_amount), item.portion_unit)}
                      </li>
                    ))}
                  </ul>
                  <p className="text-sm text-stone-700">
                    {fmt(t.meals.item.summary, {
                      kcal: formatNumber(Math.round(mid.kcal)),
                      protein: formatNumber(Math.round(mid.protein)),
                      carbs: formatNumber(Math.round(mid.carbs)),
                      fat: formatNumber(Math.round(mid.fat)),
                    })}
                  </p>
                  {low ? (
                    <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
                      <p className="font-medium">{t.today.lowProtein}</p>
                      <p>{meatless ? t.today.lowProteinFixMeatless : t.today.lowProteinFix}</p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-xl bg-stone-100 p-4 text-sm">
        <p>{fmt(t.today.b12Week, { n: b12Count })}</p>
        {b12Count < 2 ? <p>{t.today.b12Reminder}</p> : null}
        <p>{t.today.mealOrderTip}</p>
      </section>
    </>
  );
}
