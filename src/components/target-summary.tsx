import { fmt, formatNumber, t } from "@/i18n";
import type { DayTargets } from "@/lib/targets/mapping";

/** Read-only list of today's target ranges. */
export function TargetSummary({ targets }: { targets: DayTargets }) {
  const rows = [
    { label: t.targets.kcal, r: targets.kcal, unit: t.targets.unitKcal },
    { label: t.targets.protein, r: targets.proteinG, unit: t.targets.unitG },
    { label: t.targets.carbs, r: targets.carbsG, unit: t.targets.unitG },
    { label: t.targets.fat, r: targets.fatG, unit: t.targets.unitG },
    { label: t.targets.fiber, r: targets.fiberG, unit: t.targets.unitG },
  ];
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-xl border border-stone-300 bg-white p-4">
      {rows.map(({ label, r, unit }) => (
        <div key={label} className="contents">
          <dt className="text-stone-700">{label}</dt>
          <dd
            className="text-right font-semibold tabular-nums"
            aria-label={fmt(t.targets.rangeLabel, { label, min: r.min, max: r.max, unit })}
          >
            {formatNumber(r.min)}–{formatNumber(r.max)} {unit}
          </dd>
        </div>
      ))}
    </dl>
  );
}
