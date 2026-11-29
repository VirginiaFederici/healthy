import { describe, expect, it } from "vitest";
import * as H from "./health.js";

const TZ = "America/Argentina/Cordoba";
const rec = (type, start, end, value, extra = "") =>
  `<Record type="${type}" sourceName="${extra.includes("sourceName") ? "" : "iPhone de Vir"}" unit="count" startDate="${start}" endDate="${end}" value="${value}" ${extra}/>`;

function run(xml, { since = "2000-01-01", chunk = 7 } = {}) {
  const agg = H.createHealthAggregator({ timeZone: TZ, since });
  const parser = H.createHealthParser(agg);
  for (let i = 0; i < xml.length; i += chunk) parser.feed(xml.slice(i, i + chunk)); // tiny chunks: tags split anywhere
  const stats = parser.end();
  return { ...agg.result(), stats };
}

const wrap = (body) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE HealthData [\n<!ATTLIST Record type CDATA #REQUIRED>\n]>\n<HealthData locale="es_AR">\n<ExportDate value="2026-11-29 10:00:00 -0300"/>\n${body}\n</HealthData>\n`;

describe("dates", () => {
  it("parses Apple's format with offset", () => {
    expect(H.parseHealthDate("2026-11-28 23:30:00 -0300").toISOString()).toBe(
      "2026-11-29T02:30:00.000Z",
    );
    expect(H.parseHealthDate("ayer")).toBeNull();
  });
});

describe("streaming parser", () => {
  it("handles tags split across chunks, metadata children and entities", () => {
    const xml = wrap(`
${rec("HKQuantityTypeIdentifierStepCount", "2026-11-28 08:00:00 -0300", "2026-11-28 08:10:00 -0300", 1200)}
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Vir &amp; Co" unit="count" startDate="2026-11-28 09:00:00 -0300" endDate="2026-11-28 09:10:00 -0300" value="800">
  <MetadataEntry key="HKMetadataKeySyncVersion" value="2"/>
</Record>
<Record type="HKQuantityTypeIdentifierHeartRate" sourceName="Watch" unit="count/min" startDate="2026-11-28 09:00:00 -0300" endDate="2026-11-28 09:00:00 -0300" value="80"/>`);
    for (const chunk of [1, 3, 7, 64, 100000]) {
      const r = run(xml, { chunk });
      expect(r.stats.records, `chunk ${chunk}`).toBe(2); // heart rate ignored
      expect(r.days[0]).toMatchObject({ date: "2026-11-28", steps: 1200 }); // 2 sources → max, not sum
    }
  });

  it("empty or non-Health files give nothing and say so", () => {
    expect(run("").days).toEqual([]);
    expect(run("hola, no soy un export").stats.sawRoot).toBe(false);
    expect(run(wrap("")).stats.sawRoot).toBe(true);
  });

  it("a file cut in the middle keeps what was complete and counts the broken end", () => {
    const xml =
      wrap(
        rec(
          "HKQuantityTypeIdentifierStepCount",
          "2026-11-28 08:00:00 -0300",
          "2026-11-28 08:10:00 -0300",
          500,
        ),
      ).replace("</HealthData>\n", "") + `<Record type="HKQuantityTypeIdentifierStepCount" startDa`;
    const r = run(xml);
    expect(r.days[0].steps).toBe(500);
    expect(r.stats.skippedMalformed).toBe(1);
  });

  it("skips records with impossible dates without failing", () => {
    const r = run(wrap(rec("HKQuantityTypeIdentifierStepCount", "29/11/2026", "x", 100)));
    expect(r.days).toEqual([]);
  });
});

describe("aggregation", () => {
  it("iPhone + Watch: takes the larger source per day instead of adding them", () => {
    const xml = wrap(`
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-11-28 08:00:00 -0300" endDate="2026-11-28 09:00:00 -0300" value="4000"/>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-11-28 18:00:00 -0300" endDate="2026-11-28 19:00:00 -0300" value="3000"/>
<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-11-28 08:00:00 -0300" endDate="2026-11-28 19:00:00 -0300" value="7600"/>`);
    expect(run(xml).days[0].steps).toBe(7600);
  });

  it("assigns records to the local day (late night UTC is still yesterday in Córdoba)", () => {
    const xml = wrap(
      rec(
        "HKQuantityTypeIdentifierStepCount",
        "2026-11-29 01:30:00 +0000",
        "2026-11-29 01:40:00 +0000",
        300,
      ),
    );
    expect(run(xml).days[0].date).toBe("2026-11-28");
  });

  it("weight in lb is converted; the last weigh-in of the day wins", () => {
    const xml = wrap(`
<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Balanza" unit="lb" startDate="2026-11-28 07:00:00 -0300" endDate="2026-11-28 07:00:00 -0300" value="137.0"/>
<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Balanza" unit="kg" startDate="2026-11-28 20:00:00 -0300" endDate="2026-11-28 20:00:00 -0300" value="62.4"/>
<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Balanza" unit="kg" startDate="2026-11-27 07:00:00 -0300" endDate="2026-11-27 07:00:00 -0300" value="9000"/>`);
    expect(run(xml).weights).toEqual([
      { date: "2026-11-28", kind: "weight", value: 62.4, source: "apple_health" },
    ]);
    const lbOnly = wrap(
      `<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="B" unit="lb" startDate="2026-11-28 07:00:00 -0300" endDate="2026-11-28 07:00:00 -0300" value="137"/>`,
    );
    expect(run(lbOnly).weights[0].value).toBe(62.1);
  });

  it("sleep counts asleep stages (not in bed) on the wake-up day; energy in kJ converted", () => {
    const xml = wrap(`
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-11-27 23:30:00 -0300" endDate="2026-11-28 03:30:00 -0300" value="HKCategoryValueSleepAnalysisAsleepCore"/>
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-11-28 03:30:00 -0300" endDate="2026-11-28 06:30:00 -0300" value="HKCategoryValueSleepAnalysisAsleepREM"/>
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="iPhone" startDate="2026-11-27 23:00:00 -0300" endDate="2026-11-28 07:00:00 -0300" value="HKCategoryValueSleepAnalysisInBed"/>
<Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="Watch" unit="kJ" startDate="2026-11-28 10:00:00 -0300" endDate="2026-11-28 11:00:00 -0300" value="1046"/>
<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="2026-11-28 10:00:00 -0300" endDate="2026-11-28 10:00:00 -0300" value="58"/>`);
    expect(run(xml).days[0]).toMatchObject({
      date: "2026-11-28",
      sleep_min: 420,
      active_kcal: 250,
      resting_hr: 58,
    });
  });

  it("workouts: kinds, energy from statistics or old attribute, duplicates collapsed", () => {
    const w = (type, start, end, inner = "", attrs = "") =>
      `<Workout workoutActivityType="${type}" duration="45" durationUnit="min" sourceName="Watch" startDate="${start}" endDate="${end}" ${attrs}>${inner}</Workout>`;
    const stat = `<WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="x" endDate="y" sum="320" unit="kcal"/>`;
    const xml = wrap(`
${w("HKWorkoutActivityTypeCycling", "2026-11-26 18:00:00 -0300", "2026-11-26 18:45:00 -0300", stat)}
${w("HKWorkoutActivityTypeCycling", "2026-11-26 18:00:00 -0300", "2026-11-26 18:45:00 -0300", stat)}
${w("HKWorkoutActivityTypeTraditionalStrengthTraining", "2026-11-27 08:00:00 -0300", "2026-11-27 09:00:00 -0300", "", 'totalEnergyBurned="210" totalEnergyBurnedUnit="kcal"')}
<Workout workoutActivityType="HKWorkoutActivityTypePilates" duration="3000" durationUnit="s" startDate="2026-11-28 08:00:00 -0300" endDate="2026-11-28 08:50:00 -0300"/>`);
    const r = run(xml);
    const all = r.days.flatMap((d) => d.workouts);
    expect(all.map((x) => [x.date, x.kind, x.minutes, x.kcal])).toEqual([
      ["2026-11-26", "bici", 45, 320],
      ["2026-11-27", "gym", 45, 210],
      ["2026-11-28", "suave", 50, null],
    ]);
  });

  it("only keeps days since the cut-off", () => {
    const xml = wrap(
      rec(
        "HKQuantityTypeIdentifierStepCount",
        "2024-01-01 08:00:00 -0300",
        "2024-01-01 09:00:00 -0300",
        900,
      ),
    );
    const r = run(xml, { since: "2025-11-29" });
    expect(r.days).toEqual([]);
    expect(r.counts.outOfRange).toBe(1);
  });

  it("a large export (200k records) streams fine", () => {
    const agg = H.createHealthAggregator({ timeZone: TZ, since: "2000-01-01" });
    const parser = H.createHealthParser(agg);
    parser.feed(wrap("").split("</HealthData>")[0]);
    const t0 = Date.now();
    for (let i = 0; i < 200_000; i++) {
      const day = String(1 + (i % 28)).padStart(2, "0");
      parser.feed(
        rec(
          "HKQuantityTypeIdentifierStepCount",
          `2026-10-${day} 08:00:00 -0300`,
          `2026-10-${day} 08:01:00 -0300`,
          10,
        ) + "\n",
      );
    }
    parser.feed("</HealthData>");
    const stats = parser.end();
    expect(stats.records).toBe(200_000);
    expect(agg.result().days).toHaveLength(28);
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});

describe("workout kinds and energy", () => {
  it.each([
    ["HKWorkoutActivityTypeTraditionalStrengthTraining", "gym"],
    ["HKWorkoutActivityTypeFunctionalStrengthTraining", "funcional"],
    ["HKWorkoutActivityTypeHighIntensityIntervalTraining", "funcional"],
    ["HKWorkoutActivityTypeRunning", "correr"],
    ["HKWorkoutActivityTypeCycling", "bici"],
    ["HKWorkoutActivityTypeYoga", "suave"],
    ["HKWorkoutActivityTypeWalking", "caminata"],
    ["HKWorkoutActivityTypeSwimming", "otro"],
  ])("%s → %s", (type, kind) => {
    expect(H.workoutKind(type)).toBe(kind);
  });
  it("energy: weights 5 METs, cardio by type, walking and yoga add nothing", () => {
    expect(H.workoutKcal({ kind: "gym", minutes: 60 }, 62)).toBe(248);
    expect(H.workoutKcal({ kind: "bici", minutes: 45 }, 62)).toBe(279);
    expect(H.workoutKcal({ kind: "caminata", minutes: 60 }, 62)).toBe(0);
    expect(H.workoutKcal({ kind: "suave", minutes: 60 }, 62)).toBe(0);
  });
});

describe("merging into stored days", () => {
  const imported = {
    date: "2026-11-28",
    steps: 9000,
    workouts: [{ id: "ah-1", kind: "bici", minutes: 45, source: "apple_health" }],
  };
  it("keeps meals, manual workouts, manual steps and toggles", () => {
    const stored = {
      date: "2026-11-28",
      meals: [{ id: "m" }],
      cardio: false,
      steps_manual: 11000,
      workouts: [{ id: "man", kind: "gym", minutes: 60, source: "manual" }],
    };
    const out = H.mergeImportedDay(stored, imported);
    expect(out.meals).toEqual([{ id: "m" }]);
    expect(out.cardio).toBe(false);
    expect(out.workouts.map((w) => w.id)).toEqual(["man", "ah-1"]);
    expect(H.daySteps(out)).toBe(11000); // typed by hand wins
    expect(out.health.steps).toBe(9000);
  });
  it("re-importing is idempotent", () => {
    const once = H.mergeImportedDay(null, imported);
    const twice = H.mergeImportedDay(once, imported);
    expect(twice.workouts).toHaveLength(1);
  });
  it("summary sentence", () => {
    expect(
      H.importSummary({
        days: [
          { steps: 1, workouts: [{}, {}] },
          { steps: 2, workouts: [] },
        ],
        weights: [{}],
      }),
    ).toBe("Importamos 2 días de pasos, 2 entrenamientos y 1 pesos.");
  });
});

describe("habits from the last 8 weeks", () => {
  const today = "2026-11-29";
  const days = [];
  for (let i = 1; i <= 56; i++) {
    const d = new Date(Date.UTC(2026, 10, 29 - i)).toISOString().slice(0, 10);
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
    const workouts = [];
    if (wd === 1 || wd === 4) workouts.push({ kind: "gym", minutes: 60 });
    if (wd === 3) workouts.push({ kind: "bici", minutes: 50 });
    days.push({ date: d, health: { steps: 11000 }, workouts });
  }
  it("finds steps band, training weekdays, cardio type and length", () => {
    expect(H.suggestHabits(days, today)).toMatchObject({
      avgSteps: 11000,
      stepsBand: "8k_12k",
      gymWeekdays: [1, 4],
      cardioWeekdays: [3],
      cardioTypes: ["bici"],
      cardioMinutes: 45,
    });
  });
  it("needs at least 14 days of data", () => {
    expect(H.suggestHabits(days.slice(0, 10), today)).toBeNull();
  });
  it("manual steps count too", () => {
    const manual = days.map((d) => ({ date: d.date, steps_manual: 4000, workouts: [] }));
    expect(H.suggestHabits(manual, today).stepsBand).toBe("lt5k");
  });
});

describe("only the chosen data types are imported", () => {
  const xml = wrap(`
${rec("HKQuantityTypeIdentifierStepCount", "2026-11-28 08:00:00 -0300", "2026-11-28 09:00:00 -0300", 5000)}
<Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-11-27 23:30:00 -0300" endDate="2026-11-28 06:30:00 -0300" value="HKCategoryValueSleepAnalysisAsleepCore"/>
<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="2026-11-28 10:00:00 -0300" endDate="2026-11-28 10:00:00 -0300" value="58"/>
<Record type="HKQuantityTypeIdentifierBodyMass" sourceName="B" unit="kg" startDate="2026-11-28 07:00:00 -0300" endDate="2026-11-28 07:00:00 -0300" value="62"/>
<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30" durationUnit="min" startDate="2026-11-28 18:00:00 -0300" endDate="2026-11-28 18:30:00 -0300"/>`);
  const runWith = (include) => {
    const agg = H.createHealthAggregator({ timeZone: TZ, since: "2000-01-01", include });
    const p = H.createHealthParser(agg);
    p.feed(xml);
    p.end();
    return agg.result();
  };
  it("defaults leave sleep and heart rate out", () => {
    const r = runWith(H.DEFAULT_HEALTH_TYPES);
    expect(r.days[0]).toMatchObject({ steps: 5000 });
    expect(r.days[0].sleep_min).toBeUndefined();
    expect(r.days[0].resting_hr).toBeUndefined();
    expect(r.days[0].workouts).toHaveLength(1);
    expect(r.weights).toHaveLength(1);
  });
  it("only steps", () => {
    const r = runWith(["steps"]);
    expect(r.days[0].workouts).toHaveLength(0);
    expect(r.weights).toHaveLength(0);
  });
  it("everything when chosen", () => {
    const r = runWith(Object.keys(H.HEALTH_TYPES));
    expect(r.days[0]).toMatchObject({ sleep_min: 420, resting_hr: 58 });
  });
});
