import { describe, expect, it } from "vitest";
import { computeDefaultTargets } from "@/lib/nutrition/targets";
import { isGymDay, rowToTargets, targetsForDay, targetsToRow, type TargetsRow } from "./mapping";

const t = computeDefaultTargets({
  sex: "female",
  ageYears: 35,
  heightCm: 177,
  weightKg: 62,
  stepsBand: "8k_12k",
});

describe("targets mapping", () => {
  it("round-trips through a database row", () => {
    const row = { ...targetsToRow("u1", t, "computed"), updated_at: "x" } as TargetsRow;
    expect(rowToTargets(row)).toEqual(t);
  });

  it("targetsForDay changes only kcal and carbs", () => {
    const rest = targetsForDay(t, false);
    const gym = targetsForDay(t, true);
    expect(gym.proteinG).toEqual(rest.proteinG);
    expect(gym.fatG).toEqual(rest.fatG);
    expect(gym.kcal.min).toBeGreaterThan(rest.kcal.min);
    expect(gym.carbsG.min).toBeGreaterThan(rest.carbsG.min);
  });

  it("isGymDay: manual override wins over usual weekdays", () => {
    expect(isGymDay(null, [1, 3], 1)).toBe(true);
    expect(isGymDay(null, [1, 3], 2)).toBe(false);
    expect(isGymDay(false, [1, 3], 1)).toBe(false);
    expect(isGymDay(true, [], 2)).toBe(true);
  });
});
