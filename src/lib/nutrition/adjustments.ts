/**
 * Monthly adjustment suggestion based on weight and waist trends (product rule):
 * - weight drops > 1 kg in 4 weeks            -> suggest +1/2 starch portion
 * - weight AND waist both rise                 -> suggest -1/2 starch portion at dinner
 *
 * To avoid reacting to day-to-day noise (water, food in the gut) we compare 7-day weight
 * averages, and require the rise to exceed typical measurement error:
 * weight > +0.5 kg, waist > +1 cm (tape-measure repeatability is around 1 cm).
 */

export interface Measurement {
  /** Local date in the user's time zone, 'YYYY-MM-DD'. */
  date: string;
  value: number;
}

export type Adjustment =
  | { kind: "not_enough_data" }
  | { kind: "keep"; weightChangeKg: number; waistChangeCm: number | null }
  | { kind: "add_half_starch"; weightChangeKg: number }
  | { kind: "remove_half_starch_dinner"; weightChangeKg: number; waistChangeCm: number }
  | { kind: "measure_waist"; weightChangeKg: number };

export const WEIGHT_DROP_THRESHOLD_KG = 1;
export const WEIGHT_RISE_THRESHOLD_KG = 0.5;
export const WAIST_RISE_THRESHOLD_CM = 1;

const DAY_MS = 86_400_000;

function daysBetween(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(toDate) - Date.parse(fromDate)) / DAY_MS);
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Average of entries whose age (days before `today`) is within [minDays, maxDays]. */
function averageInWindow(
  entries: readonly Measurement[],
  today: string,
  minDays: number,
  maxDays: number,
): number | null {
  return mean(
    entries
      .filter((m) => {
        const age = daysBetween(m.date, today);
        return age >= minDays && age <= maxDays;
      })
      .map((m) => m.value),
  );
}

function waistChange(waist: readonly Measurement[], today: string): number | null {
  const recent = [...waist]
    .filter((m) => daysBetween(m.date, today) >= 0 && daysBetween(m.date, today) <= 14)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!recent) return null;
  const previous = [...waist]
    .filter((m) => daysBetween(m.date, recent.date) >= 21)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!previous) return null;
  return round1(recent.value - previous.value);
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function suggestAdjustment(
  weights: readonly Measurement[],
  waist: readonly Measurement[],
  today: string,
): Adjustment {
  const current = averageInWindow(weights, today, 0, 6);
  const baseline = averageInWindow(weights, today, 21, 35);
  if (current === null || baseline === null) return { kind: "not_enough_data" };

  const weightChangeKg = round1(current - baseline);
  const waistChangeCm = waistChange(waist, today);

  if (weightChangeKg < -WEIGHT_DROP_THRESHOLD_KG) {
    return { kind: "add_half_starch", weightChangeKg };
  }
  if (weightChangeKg > WEIGHT_RISE_THRESHOLD_KG) {
    if (waistChangeCm === null) return { kind: "measure_waist", weightChangeKg };
    if (waistChangeCm > WAIST_RISE_THRESHOLD_CM) {
      return { kind: "remove_half_starch_dinner", weightChangeKg, waistChangeCm };
    }
  }
  return { kind: "keep", weightChangeKg, waistChangeCm };
}
