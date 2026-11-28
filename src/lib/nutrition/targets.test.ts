import { describe, expect, it } from "vitest";
import {
  ageFromBirthYear,
  computeDefaultTargets,
  gymSessionKcal,
  proteinAboveEvidence,
  restingEnergy,
  TargetInputError,
  type TargetInputs,
} from "./targets";

// Example profile from the product brief (test data only).
const example: TargetInputs = {
  sex: "female",
  ageYears: 35,
  heightCm: 177,
  weightKg: 62,
  stepsBand: "8k_12k",
};

describe("restingEnergy (Mifflin-St Jeor)", () => {
  it("matches the published equation for a woman", () => {
    // 10*62 + 6.25*177 - 5*35 - 161 = 1390.25
    expect(restingEnergy(example)).toBeCloseTo(1390.25, 2);
  });

  it("adds 166 kcal for male vs female with the same body", () => {
    const male = restingEnergy({ ...example, sex: "male" });
    expect(male - restingEnergy(example)).toBeCloseTo(166, 5);
  });
});

describe("gymSessionKcal", () => {
  it("uses (5 MET - 1) x kg x hours", () => {
    expect(gymSessionKcal(62)).toBe(248);
    expect(gymSessionKcal(62, 30)).toBe(124);
    expect(gymSessionKcal(62, 0)).toBe(0);
  });
});

describe("computeDefaultTargets", () => {
  const t = computeDefaultTargets(example);

  it("keeps calories at maintenance as a +/-5% range", () => {
    // rest estimate 1390.25 * 1.6 = 2224.4
    expect(t.kcalRest).toEqual({ min: 2110, max: 2340 });
    // gym estimate 2224.4 + 248 = 2472.4
    expect(t.kcalGym).toEqual({ min: 2350, max: 2600 });
  });

  it("sets protein at 1.6-2.0 g/kg, same on gym and rest days", () => {
    expect(t.proteinG).toEqual({ min: 100, max: 125 });
  });

  it("puts fat inside 25-35% of energy", () => {
    expect(t.fatG.min * 9).toBeGreaterThanOrEqual(0.24 * 2224);
    expect(t.fatG.max * 9).toBeLessThanOrEqual(0.36 * 2224);
  });

  it("raises carbs on gym days by roughly the session cost / 4", () => {
    const diffMin = t.carbsGymG.min - t.carbsRestG.min;
    const diffMax = t.carbsGymG.max - t.carbsRestG.max;
    for (const d of [diffMin, diffMax]) {
      expect(d).toBeGreaterThanOrEqual(55);
      expect(d).toBeLessThanOrEqual(70);
    }
  });

  it("macro energy at the middle of the ranges adds up to the calorie estimate", () => {
    const mid = (r: { min: number; max: number }) => (r.min + r.max) / 2;
    const kcal = mid(t.proteinG) * 4 + mid(t.carbsRestG) * 4 + mid(t.fatG) * 9;
    expect(Math.abs(kcal - 2224)).toBeLessThan(60);
  });

  it("returns ranges with min <= max", () => {
    for (const r of [t.kcalRest, t.kcalGym, t.proteinG, t.carbsRestG, t.carbsGymG, t.fatG]) {
      expect(r.min).toBeLessThanOrEqual(r.max);
    }
  });

  it("uses fiber 25-35 g and 4 meals of 25-35 g protein", () => {
    expect(t.fiberG).toEqual({ min: 25, max: 35 });
    expect(t.mealsPerDay).toBe(4);
    expect(t.proteinPerMealG).toEqual({ min: 25, max: 35 });
  });

  it("gives more energy with more daily steps", () => {
    const low = computeDefaultTargets({ ...example, stepsBand: "lt5k" });
    const high = computeDefaultTargets({ ...example, stepsBand: "gt12k" });
    expect(low.kcalRest.max).toBeLessThan(high.kcalRest.min);
  });

  it.each([
    ["ageYears", { ageYears: 17 }],
    ["ageYears", { ageYears: Number.NaN }],
    ["heightCm", { heightCm: 50 }],
    ["weightKg", { weightKg: 500 }],
    ["gymSessionMinutes", { gymSessionMinutes: -10 }],
  ] as const)("rejects invalid %s", (field, patch) => {
    expect(() => computeDefaultTargets({ ...example, ...patch })).toThrow(TargetInputError);
    try {
      computeDefaultTargets({ ...example, ...patch });
    } catch (e) {
      expect((e as TargetInputError).field).toBe(field);
    }
  });
});

describe("helpers", () => {
  it("ageFromBirthYear", () => {
    expect(ageFromBirthYear(1990, new Date("2026-11-28T12:00:00Z"))).toBe(36);
  });

  it("proteinAboveEvidence flags > 2.2 g/kg", () => {
    expect(proteinAboveEvidence(130, 62)).toBe(false); // 2.10 g/kg
    expect(proteinAboveEvidence(140, 62)).toBe(true); // 2.26 g/kg
  });
});
