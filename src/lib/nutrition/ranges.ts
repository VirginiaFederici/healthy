import type { Range } from "./targets";

/** A nutrient value expressed as an estimate range (AI or hand-portion based). */
export interface LowHigh {
  low: number;
  high: number;
}

export function midpoint(r: LowHigh): number {
  return (r.low + r.high) / 2;
}

export function sumRanges(values: readonly LowHigh[]): LowHigh {
  return values.reduce<LowHigh>(
    (acc, v) => ({ low: acc.low + v.low, high: acc.high + v.high }),
    { low: 0, high: 0 },
  );
}

export function scaleRange(r: LowHigh, factor: number): LowHigh {
  if (!Number.isFinite(factor) || factor < 0) throw new RangeError("factor must be >= 0");
  return { low: r.low * factor, high: r.high * factor };
}

/** Normalises a range that came in reversed (e.g. from user edits). */
export function normalizeRange(r: LowHigh): LowHigh {
  return r.low <= r.high ? r : { low: r.high, high: r.low };
}

export type TargetStatus = "below" | "within" | "above";

/** Compares a consumed amount (usually a midpoint) with a target range. */
export function statusAgainst(value: number, target: Range): TargetStatus {
  if (value < target.min) return "below";
  if (value > target.max) return "above";
  return "within";
}

/** 0..1 progress towards the bottom of the target range, for progress bars. */
export function progressToward(value: number, target: Range): number {
  if (target.min <= 0) return 1;
  return Math.max(0, Math.min(1, value / target.min));
}
