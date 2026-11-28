import type { Metadata } from "next";
import { fmt, formatNumber, t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";
import { suggestAdjustment, type Adjustment } from "@/lib/nutrition/adjustments";
import { deleteMeasurement } from "@/lib/progress/actions";
import { createClient } from "@/lib/supabase/server";
import { localDate } from "@/lib/time";
import { MeasurementForm } from "./measurement-form";

export const metadata: Metadata = { title: t.progress.title };

function suggestionText(a: Adjustment): string {
  const s = t.progress.suggestion;
  switch (a.kind) {
    case "add_half_starch":
      return fmt(s.add_half_starch, { kg: formatNumber(Math.abs(a.weightChangeKg)) });
    case "measure_waist":
      return fmt(s.measure_waist, { kg: formatNumber(a.weightChangeKg) });
    default:
      return s[a.kind];
  }
}

const dateFormat = (d: string) =>
  new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${d}T00:00:00Z`));

export default async function ProgressPage() {
  const { user, profile } = await requireOnboardedUser();
  const today = localDate(new Date(), profile.timezone);
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("body_measurements")
    .select("id, kind, value, local_date, source")
    .eq("user_id", user.id)
    .order("measured_at", { ascending: false })
    .limit(400);
  const all = rows ?? [];
  const pick = (kind: "weight_kg" | "waist_cm") =>
    all.filter((r) => r.kind === kind).map((r) => ({ date: r.local_date, value: Number(r.value) }));
  const adjustment = suggestAdjustment(pick("weight_kg"), pick("waist_cm"), today);

  return (
    <>
      <h1 className="text-2xl font-bold">{t.progress.title}</h1>
      <p>{t.progress.intro}</p>

      <section
        aria-labelledby="suggestion"
        className="rounded-xl bg-emerald-50 p-4"
        aria-live="polite"
      >
        <h2 id="suggestion" className="mb-1 font-semibold">
          {t.progress.suggestion.title}
        </h2>
        <p>{suggestionText(adjustment)}</p>
      </section>

      <MeasurementForm today={today} />

      <section aria-labelledby="history" className="flex flex-col gap-2">
        <h2 id="history" className="text-lg font-semibold">
          {t.progress.history}
        </h2>
        {all.length === 0 ? (
          <p className="text-stone-700">{t.progress.empty}</p>
        ) : (
          <ul className="divide-y divide-stone-200 rounded-xl border border-stone-300 bg-white">
            {all.slice(0, 60).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 px-4 py-2">
                <span>
                  <span className="text-stone-700">{dateFormat(m.local_date)}</span> ·{" "}
                  <span className="font-semibold tabular-nums">
                    {formatNumber(Number(m.value))} {m.kind === "weight_kg" ? "kg" : "cm"}
                  </span>{" "}
                  <span className="text-sm text-stone-600">
                    {m.kind === "weight_kg" ? t.progress.kindWeight : t.progress.kindWaist}
                  </span>
                </span>
                <form action={deleteMeasurement}>
                  <input type="hidden" name="id" value={m.id} />
                  <button
                    type="submit"
                    className="min-h-11 rounded px-2 text-sm text-red-800 underline"
                    aria-label={fmt(t.progress.deleteEntry, { date: dateFormat(m.local_date) })}
                  >
                    {t.app.delete}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
