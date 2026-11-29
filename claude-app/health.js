// Apple Health export → per-day activity, workouts and weights. Pure logic, no DOM: the page feeds
// it text chunks of export.xml as they come out of the ZIP, so a file of hundreds of MB never
// sits in memory at once.
import { localDate, CARDIO_METS } from "./logic.js";

// ---------------------------------------------------------------------------
// Streaming parser
// ---------------------------------------------------------------------------

const WANTED_RECORDS = new Set([
  "HKQuantityTypeIdentifierStepCount",
  "HKQuantityTypeIdentifierActiveEnergyBurned",
  "HKQuantityTypeIdentifierBodyMass",
  "HKQuantityTypeIdentifierRestingHeartRate",
  "HKCategoryTypeIdentifierSleepAnalysis",
]);
const MAX_ELEMENT_CHARS = 1_000_000; // a Workout with its children is a few KB; more means broken XML

const ENTITIES = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&amp;": "&" };
const decode = (v) => v.replace(/&(lt|gt|quot|apos|amp);/g, (m) => ENTITIES[m]);

export function parseAttrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([A-Za-z_:][\w:.-]*)="([^"]*)"/g)) out[m[1]] = decode(m[2]);
  return out;
}

/** "2024-03-01 08:15:22 -0300" → Date, or null. */
export function parseHealthDate(s) {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-])(\d{2})(\d{2})$/.exec(
    String(s ?? "").trim(),
  );
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}${m[3]}${m[4]}:${m[5]}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * createHealthParser({ onRecord, onWorkout }) → { feed(text), end() → stats }.
 * onRecord(attrs) gets the start-tag attributes of wanted <Record> elements;
 * onWorkout(attrs, statistics) gets <Workout> attributes plus its WorkoutStatistics children.
 */
export function createHealthParser({ onRecord, onWorkout }) {
  let buf = "";
  const stats = { records: 0, workouts: 0, skippedMalformed: 0, sawRoot: false };

  function pump(final) {
    let i = 0;
    for (;;) {
      const lt = buf.indexOf("<", i);
      if (lt === -1) {
        buf = "";
        return;
      }
      if (buf.startsWith("<HealthData", lt)) stats.sawRoot = true;
      const isRecord = buf.startsWith("<Record ", lt) || buf.startsWith("<Record\n", lt);
      const isWorkout = buf.startsWith("<Workout ", lt) || buf.startsWith("<Workout\n", lt);
      if (!isRecord && !isWorkout) {
        const gt = buf.indexOf(">", lt);
        if (gt === -1) {
          buf = buf.slice(lt);
          return finalize(final);
        }
        i = gt + 1;
        continue;
      }
      const gt = buf.indexOf(">", lt);
      if (gt === -1) {
        buf = buf.slice(lt);
        return finalize(final);
      }
      const startTag = buf.slice(lt, gt + 1);
      if (isRecord) {
        const attrs = parseAttrs(startTag);
        if (WANTED_RECORDS.has(attrs.type)) {
          stats.records++;
          onRecord?.(attrs);
        }
        i = gt + 1; // children (metadata) are skipped as ordinary tags
        continue;
      }
      // Workout: need the whole element for its statistics (or a self-closing tag).
      if (startTag.endsWith("/>")) {
        stats.workouts++;
        onWorkout?.(parseAttrs(startTag), []);
        i = gt + 1;
        continue;
      }
      const close = buf.indexOf("</Workout>", gt);
      if (close === -1) {
        buf = buf.slice(lt);
        return finalize(final);
      }
      const inner = buf.slice(gt + 1, close);
      const statistics = [...inner.matchAll(/<WorkoutStatistics\b[^>]*>/g)].map((m) =>
        parseAttrs(m[0]),
      );
      stats.workouts++;
      onWorkout?.(parseAttrs(startTag), statistics);
      i = close + "</Workout>".length;
    }
  }

  function finalize(final) {
    if (buf.length > MAX_ELEMENT_CHARS) {
      stats.skippedMalformed++;
      buf = "";
    }
    if (final && buf.trim()) {
      stats.skippedMalformed++;
      buf = "";
    }
  }

  return {
    feed(text) {
      buf += text;
      pump(false);
    },
    end() {
      pump(true);
      return { ...stats };
    },
  };
}

// ---------------------------------------------------------------------------
// Workout types
// ---------------------------------------------------------------------------

/** Apple's workout type → our kind: gym, bici, correr, funcional, otro (cardio), suave, caminata. */
export function workoutKind(type) {
  const t = String(type ?? "").replace("HKWorkoutActivityType", "");
  if (/TraditionalStrengthTraining|Strength/.test(t) && !/Functional/.test(t)) return "gym";
  if (/Cycling|HandCycling/.test(t)) return "bici";
  if (/Running/.test(t)) return "correr";
  if (
    /FunctionalStrengthTraining|HighIntensityIntervalTraining|CrossTraining|MixedCardio|CoreTraining/.test(
      t,
    )
  )
    return "funcional";
  if (/Pilates|Yoga|MindAndBody|Flexibility|Cooldown|Barre|TaiChi/.test(t)) return "suave";
  if (/Walking|Hiking/.test(t)) return "caminata"; // already counted in steps
  return "otro";
}

export const WORKOUT_LABELS = {
  gym: "Pesas",
  bici: "Bici",
  correr: "Correr",
  funcional: "Funcional",
  otro: "Otro cardio",
  suave: "Pilates o yoga",
  caminata: "Caminata",
};
export const CARDIO_KINDS = ["bici", "correr", "funcional", "otro"];

/** Extra energy a logged workout adds to the day (pesas 5 METs; cardio by type; others none). */
export function workoutKcal(w, weightKg) {
  const h = Math.max(0, Number(w.minutes) || 0) / 60;
  if (w.kind === "gym") return (5 - 1) * weightKg * h;
  if (CARDIO_KINDS.includes(w.kind)) return (CARDIO_METS[w.kind] - 1) * weightKg * h;
  return 0;
}

// ---------------------------------------------------------------------------
// Aggregation into days
// ---------------------------------------------------------------------------

const ASLEEP = /HKCategoryValueSleepAnalysisAsleep/;

/**
 * Collects parsed elements into per-day values in the person's time zone. Only days on or after
 * `since` ('YYYY-MM-DD') are kept.
 *
 * iPhone and Apple Watch both record steps and energy for the same minutes, so values are summed
 * per source and the day takes the largest source (summing sources would double count).
 */
/** Data types a person can choose to import (data minimisation, Ley 25.326 art. 4). */
export const HEALTH_TYPES = {
  steps: ["HKQuantityTypeIdentifierStepCount", "HKQuantityTypeIdentifierActiveEnergyBurned"],
  workouts: [],
  weight: ["HKQuantityTypeIdentifierBodyMass"],
  sleep: ["HKCategoryTypeIdentifierSleepAnalysis"],
  heart: ["HKQuantityTypeIdentifierRestingHeartRate"],
};
export const DEFAULT_HEALTH_TYPES = ["steps", "workouts", "weight"];

export function createHealthAggregator({ timeZone, since, include = Object.keys(HEALTH_TYPES) }) {
  const allowed = new Set(include.flatMap((k) => HEALTH_TYPES[k] ?? []));
  const wantWorkouts = include.includes("workouts");
  const perSource = new Map(); // date -> metric -> source -> sum
  const hr = new Map(); // date -> [values]
  const sleep = new Map(); // date -> source -> minutes
  const weights = new Map(); // date -> { at, kg }
  const workouts = new Map(); // key -> workout
  const counts = { outOfRange: 0, badDates: 0 };

  const day = (d) => localDate(d, timeZone);
  const add = (map, date, key, source, v) => {
    if (!map.has(date)) map.set(date, new Map());
    const m = map.get(date);
    if (!m.has(key)) m.set(key, new Map());
    const s = m.get(key);
    s.set(source, (s.get(source) ?? 0) + v);
  };

  function onRecord(a) {
    if (!allowed.has(a.type)) return; // not chosen: never stored, not even counted
    const start = parseHealthDate(a.startDate);
    const end = parseHealthDate(a.endDate) ?? start;
    if (!start) {
      counts.badDates++;
      return;
    }
    const date = day(a.type === "HKCategoryTypeIdentifierSleepAnalysis" ? end : start);
    if (date < since) {
      counts.outOfRange++;
      return;
    }
    const source = a.sourceName || "?";
    const value = Number(a.value);
    switch (a.type) {
      case "HKQuantityTypeIdentifierStepCount":
        if (value >= 0) add(perSource, date, "steps", source, value);
        break;
      case "HKQuantityTypeIdentifierActiveEnergyBurned": {
        const kcal = a.unit === "kJ" ? value / 4.184 : value;
        if (kcal >= 0) add(perSource, date, "active_kcal", source, kcal);
        break;
      }
      case "HKQuantityTypeIdentifierRestingHeartRate":
        if (value > 20 && value < 250) hr.set(date, [...(hr.get(date) ?? []), value]);
        break;
      case "HKCategoryTypeIdentifierSleepAnalysis":
        if (ASLEEP.test(a.value ?? "")) {
          const minutes = (end - start) / 60000;
          if (minutes > 0 && minutes < 24 * 60) {
            if (!sleep.has(date)) sleep.set(date, new Map());
            const s = sleep.get(date);
            s.set(source, (s.get(source) ?? 0) + minutes);
          }
        }
        break;
      case "HKQuantityTypeIdentifierBodyMass": {
        const kg = a.unit === "lb" ? value * 0.45359237 : value;
        if (kg >= 30 && kg <= 300) {
          const prev = weights.get(date);
          if (!prev || start > prev.at)
            weights.set(date, { at: start, kg: Math.round(kg * 10) / 10 });
        }
        break;
      }
    }
  }

  function onWorkout(a, statistics) {
    if (!wantWorkouts) return;
    const start = parseHealthDate(a.startDate);
    const end = parseHealthDate(a.endDate);
    if (!start || !end || end < start) {
      counts.badDates++;
      return;
    }
    const date = day(start);
    if (date < since) {
      counts.outOfRange++;
      return;
    }
    let minutes = Number(a.duration);
    if (a.durationUnit === "s" || a.durationUnit === "sec") minutes /= 60;
    if (a.durationUnit === "hr" || a.durationUnit === "h") minutes *= 60;
    if (!(minutes > 0)) minutes = (end - start) / 60000;
    const energyStat = statistics.find(
      (s) => s.type === "HKQuantityTypeIdentifierActiveEnergyBurned",
    );
    let kcal = Number(energyStat?.sum ?? a.totalEnergyBurned);
    if ((energyStat?.unit ?? a.totalEnergyBurnedUnit) === "kJ") kcal /= 4.184;
    const kind = workoutKind(a.workoutActivityType);
    const w = {
      id: `ah-${start.getTime()}-${end.getTime()}-${kind}`,
      date,
      kind,
      minutes: Math.round(minutes),
      kcal: Number.isFinite(kcal) && kcal > 0 ? Math.round(kcal) : null,
      start: start.toISOString(),
      end: end.toISOString(),
      source: "apple_health",
    };
    workouts.set(w.id, w); // same start/end/kind twice (duplicate export lines) → one workout
  }

  function result() {
    const days = new Map();
    const get = (date) => {
      if (!days.has(date)) days.set(date, { date, workouts: [] });
      return days.get(date);
    };
    for (const [date, metrics] of perSource) {
      for (const [metric, sources] of metrics)
        get(date)[metric] = Math.round(Math.max(...sources.values()));
    }
    for (const [date, values] of hr)
      get(date).resting_hr = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    for (const [date, sources] of sleep)
      get(date).sleep_min = Math.round(Math.max(...sources.values()));
    for (const w of workouts.values()) get(w.date).workouts.push(w);
    for (const d of days.values()) d.workouts.sort((a, b) => a.start.localeCompare(b.start));
    const weightList = [...weights.entries()].map(([date, w]) => ({
      date,
      kind: "weight",
      value: w.kg,
      source: "apple_health",
    }));
    return {
      days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
      weights: weightList.sort((a, b) => b.date.localeCompare(a.date)),
      counts,
    };
  }

  return { onRecord, onWorkout, result };
}

/** One-line summary for the person, e.g. "Importamos 182 días de pasos y 64 entrenamientos." */
export function importSummary({ days, weights }) {
  const stepsDays = days.filter((d) => d.steps > 0).length;
  const workouts = days.reduce((n, d) => n + d.workouts.length, 0);
  const sleepDays = days.filter((d) => d.sleep_min > 0).length;
  const parts = [`${stepsDays} días de pasos`, `${workouts} entrenamientos`];
  if (weights.length) parts.push(`${weights.length} pesos`);
  if (sleepDays) parts.push(`${sleepDays} noches de sueño`);
  const last = parts.pop();
  return `Importamos ${parts.join(", ")} y ${last}.`;
}

// ---------------------------------------------------------------------------
// Merging into a stored day: imported values never overwrite what the person typed
// ---------------------------------------------------------------------------

/**
 * Stored day + imported day → new stored day. Imported values live under `health` and imported
 * workouts are replaced as a set (re-importing is idempotent). Manual workouts, manual steps,
 * the Pesas/Cardio toggles and meals are kept as they were.
 */
export function mergeImportedDay(stored, imported) {
  const base = stored ?? { date: imported.date, meals: [] };
  const manualWorkouts = (base.workouts ?? []).filter((w) => w.source !== "apple_health");
  const { workouts, date, ...metrics } = imported;
  return {
    ...base,
    date,
    health: { ...metrics, imported_at: new Date().toISOString() },
    workouts: [...manualWorkouts, ...workouts],
  };
}

/** Effective steps for a day: what the person typed wins over Apple Health. */
export const daySteps = (d) =>
  Number.isFinite(d?.steps_manual) ? d.steps_manual : (d?.health?.steps ?? null);

// ---------------------------------------------------------------------------
// Habits from the last 8 weeks (suggestion only; the person accepts or not)
// ---------------------------------------------------------------------------

const STEP_BANDS = [
  ["lt5k", 5000],
  ["5k_8k", 8000],
  ["8k_12k", 12000],
  ["gt12k", Infinity],
];
const MINUTE_CHOICES = [30, 45, 60, 90];

export function stepsBandFor(avg) {
  return STEP_BANDS.find(([, upper]) => avg < upper)[0];
}

function weekday(date) {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

/**
 * From stored days (any source), proposes the person's usual steps band, weights days, cardio
 * days, cardio types and session length. Needs at least 14 days with steps or workouts in the
 * last 56 days; returns null otherwise.
 */
export function suggestHabits(days, today) {
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 56);
  const since = from.toISOString().slice(0, 10);
  const recent = days.filter((d) => d.date >= since && d.date < today);
  const withData = recent.filter((d) => daySteps(d) !== null || (d.workouts ?? []).length);
  if (withData.length < 14) return null;

  const steps = recent.map(daySteps).filter((s) => s !== null);
  const avgSteps = steps.length
    ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length)
    : null;

  const gymCount = new Map();
  const cardioCount = new Map();
  const typeCount = new Map();
  const cardioMinutes = [];
  for (const d of recent) {
    const ws = d.workouts ?? [];
    const wd = weekday(d.date);
    if (ws.some((w) => w.kind === "gym")) gymCount.set(wd, (gymCount.get(wd) ?? 0) + 1);
    const cardio = ws.filter((w) => CARDIO_KINDS.includes(w.kind));
    if (cardio.length) cardioCount.set(wd, (cardioCount.get(wd) ?? 0) + 1);
    for (const w of cardio) {
      typeCount.set(w.kind, (typeCount.get(w.kind) ?? 0) + 1);
      cardioMinutes.push(w.minutes);
    }
  }
  // A weekday counts as usual if it happened in at least 3 of the 8 weeks.
  const usual = (m) =>
    [...m.entries()]
      .filter(([, n]) => n >= 3)
      .map(([wd]) => wd)
      .sort((a, b) => a - b);
  const median = (v) => {
    const s = [...v].sort((a, b) => a - b);
    return s.length ? s[Math.floor(s.length / 2)] : null;
  };
  const med = median(cardioMinutes);
  return {
    avgSteps,
    stepsBand: avgSteps === null ? null : stepsBandFor(avgSteps),
    gymWeekdays: usual(gymCount),
    cardioWeekdays: usual(cardioCount),
    cardioTypes: [...typeCount.entries()].filter(([, n]) => n >= 2).map(([k]) => k),
    cardioMinutes:
      med === null
        ? null
        : MINUTE_CHOICES.reduce((best, m) => (Math.abs(m - med) < Math.abs(best - med) ? m : best)),
    daysWithData: withData.length,
  };
}
