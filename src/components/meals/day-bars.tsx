import { fmt, formatNumber, t } from "@/i18n";
import type { Range } from "@/lib/nutrition/targets";

interface Bar {
  label: string;
  value: number;
  target: Range;
  unit: string;
}

/** Today's totals vs targets. The shaded band is the target range; the bar is what you ate. */
export function DayBars({ bars }: { bars: Bar[] }) {
  return (
    <ul className="flex flex-col gap-3 rounded-xl border border-stone-300 bg-white p-4">
      {bars.map((b) => {
        const scale = Math.max(b.target.max * 1.2, b.value, 1);
        const pct = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;
        const within = b.value >= b.target.min && b.value <= b.target.max;
        const label = fmt(t.today.barLabel, {
          label: b.label,
          value: formatNumber(Math.round(b.value)),
          min: formatNumber(b.target.min),
          max: formatNumber(b.target.max),
          unit: b.unit,
        });
        return (
          <li key={b.label} className="flex flex-col gap-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{b.label}</span>
              <span className="tabular-nums text-stone-700" aria-hidden="true">
                {formatNumber(Math.round(b.value))} / {formatNumber(b.target.min)}–
                {formatNumber(b.target.max)} {b.unit}
              </span>
            </div>
            <div
              role="img"
              aria-label={label}
              className="relative h-3 overflow-hidden rounded-full bg-stone-200"
            >
              <div
                className="absolute inset-y-0 bg-emerald-200"
                style={{
                  left: pct(b.target.min),
                  width: `calc(${pct(b.target.max)} - ${pct(b.target.min)})`,
                }}
              />
              <div
                className={`absolute inset-y-0 left-0 rounded-full ${within ? "bg-emerald-700" : "bg-amber-600"}`}
                style={{ width: pct(b.value) }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
