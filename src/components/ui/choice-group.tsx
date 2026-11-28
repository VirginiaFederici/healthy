import type { ReactNode } from "react";

interface Option {
  value: string;
  label: ReactNode;
}

interface Props {
  name: string;
  legend: ReactNode;
  options: readonly Option[];
  type: "radio" | "checkbox";
  defaultValue?: string | readonly string[];
  hint?: ReactNode;
  error?: string;
  /** Show options as compact chips in a row (weekdays). */
  compact?: boolean;
}

/** Accessible radio/checkbox group in a fieldset with legend. */
export function ChoiceGroup({
  name,
  legend,
  options,
  type,
  defaultValue,
  hint,
  error,
  compact,
}: Props) {
  const selected = new Set(
    defaultValue === undefined ? [] : Array.isArray(defaultValue) ? defaultValue : [defaultValue],
  );
  const hintId = hint ? `${name}-hint` : undefined;
  const errorId = error ? `${name}-error` : undefined;
  return (
    <fieldset
      className="flex flex-col gap-2"
      aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
    >
      <legend className="mb-1 text-sm font-medium text-stone-800">{legend}</legend>
      {hint ? (
        <p id={hintId} className="-mt-1 text-sm text-stone-600">
          {hint}
        </p>
      ) : null}
      <div className={compact ? "flex flex-wrap gap-2" : "flex flex-col gap-2"}>
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-stone-400 bg-white px-3 py-2 text-stone-900 has-[:checked]:border-emerald-800 has-[:checked]:bg-emerald-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-700 ${
              compact ? "min-w-14 justify-center" : ""
            }`}
          >
            <input
              type={type}
              name={name}
              value={o.value}
              defaultChecked={selected.has(o.value)}
              className={compact ? "sr-only" : "size-4 accent-emerald-800"}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-red-800">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
