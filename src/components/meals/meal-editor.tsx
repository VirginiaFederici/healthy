"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { fmt, formatNumber, t } from "@/i18n";
import type { AiMealEstimate, PortionUnit } from "@/lib/ai/meal-schema";
import { saveMeal } from "@/lib/meals/actions";
import { MEAL_TYPES, type MealItemInput, type MealType } from "@/lib/meals/schema";
import { midpoints, rescaleItem, totalsOf } from "@/lib/meals/totals";
import { PORTION_UNIT_OPTIONS } from "@/lib/nutrition/portions";

const m = t.meals;

interface EditableItem extends MealItemInput {
  key: string;
  amountText: string;
}

const MACROS = [
  ["kcal", m.item.kcal],
  ["protein_g", m.item.protein],
  ["carbs_g", m.item.carbs],
  ["fat_g", m.item.fat],
  ["fiber_g", m.item.fiber],
] as const;

let counter = 0;
const newKey = () => `item-${++counter}`;

function fromAi(estimate: AiMealEstimate | null): EditableItem[] {
  return (estimate?.items ?? []).map((i, index) => ({
    key: newKey(),
    name: i.name,
    portion_amount: i.portion_amount,
    amountText: formatNumber(i.portion_amount),
    portion_unit: i.portion_unit,
    grams_estimate: Math.round((i.grams_low + i.grams_high) / 2),
    kcal_low: i.kcal_low,
    kcal_high: i.kcal_high,
    protein_g_low: i.protein_g_low,
    protein_g_high: i.protein_g_high,
    carbs_g_low: i.carbs_g_low,
    carbs_g_high: i.carbs_g_high,
    fat_g_low: i.fat_g_low,
    fat_g_high: i.fat_g_high,
    fiber_g_low: i.fiber_g_low,
    fiber_g_high: i.fiber_g_high,
    b12_rich: i.b12_rich,
    source: "ai",
    ai_item_index: index,
  }));
}

function emptyItem(): EditableItem {
  return {
    key: newKey(),
    name: "",
    portion_amount: 1,
    amountText: "1",
    portion_unit: "unit",
    grams_estimate: null,
    kcal_low: 0,
    kcal_high: 0,
    protein_g_low: 0,
    protein_g_high: 0,
    carbs_g_low: 0,
    carbs_g_high: 0,
    fat_g_low: 0,
    fat_g_high: 0,
    fiber_g_low: 0,
    fiber_g_high: 0,
    b12_rich: false,
    source: "user",
    ai_item_index: null,
  };
}

const parseDecimal = (s: string) => {
  const n = Number(s.trim().replace(",", "."));
  return s.trim() === "" || !Number.isFinite(n) ? null : n;
};

interface Props {
  estimate: AiMealEstimate | null;
  photoId: string | null;
  estimateId: string | null;
  note: string;
  defaultMealType: MealType;
  photoUrl?: string | null;
}

export function MealEditor({
  estimate,
  photoId,
  estimateId,
  note,
  defaultMealType,
  photoUrl,
}: Props) {
  const router = useRouter();
  const formId = useId();
  const [items, setItems] = useState<EditableItem[]>(() => {
    const fromEstimate = fromAi(estimate);
    return fromEstimate.length ? fromEstimate : [emptyItem()];
  });
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (key: string, fn: (i: EditableItem) => EditableItem) =>
    setItems((prev) => prev.map((i) => (i.key === key ? fn(i) : i)));

  const total = midpoints(totalsOf(items));

  function onSave() {
    setError(null);
    if (items.length === 0) return setError(m.errors.noItems);
    const payload = items.map((i) => {
      const { key: _key, amountText: _text, ...rest } = i;
      return rest;
    });
    if (payload.some((i) => !i.name.trim() || !(i.portion_amount > 0))) {
      return setError(m.errors.invalidItems);
    }
    startTransition(async () => {
      const result = await saveMeal({
        meal_type: mealType,
        note,
        photo_id: photoId,
        ai_estimate_id: estimateId,
        items: payload,
      });
      if (result.ok) {
        router.push("/hoy?guardado=1");
      } else {
        setError(result.error === "invalid" ? m.errors.invalidItems : m.errors.server_error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
        <img src={photoUrl} alt="" className="max-h-60 w-full rounded-xl object-cover" />
      ) : null}

      {estimate?.is_food ? (
        <section
          aria-labelledby={`${formId}-ai`}
          className="flex flex-col gap-1 rounded-xl bg-sky-50 p-4 text-sky-950"
        >
          <h2 id={`${formId}-ai`} className="font-semibold">
            {estimate.message}
          </h2>
          <p className="text-sm">
            {fmt(m.confidence, { level: m.confidenceLevels[estimate.confidence] })}
          </p>
          {estimate.accuracy_questions.length ? (
            <>
              <p className="mt-1 text-sm font-medium">{m.questions}</p>
              <ul className="list-disc pl-5 text-sm">
                {estimate.accuracy_questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={`${formId}-type`} className="text-sm font-medium">
          {m.mealType}
        </label>
        <select
          id={`${formId}-type`}
          value={mealType}
          onChange={(e) => setMealType(e.target.value as MealType)}
          className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 py-2"
        >
          {MEAL_TYPES.map((type) => (
            <option key={type} value={type}>
              {m.mealTypes[type]}
            </option>
          ))}
        </select>
      </div>

      <ul className="flex flex-col gap-3">
        {items.map((item, index) => {
          const id = `${formId}-${item.key}`;
          const mid = midpoints(totalsOf([item]));
          return (
            <li
              key={item.key}
              className="flex flex-col gap-3 rounded-xl border border-stone-300 bg-white p-4"
            >
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-name`} className="text-sm font-medium">
                  {m.item.name} {index + 1}
                </label>
                <input
                  id={`${id}-name`}
                  value={item.name}
                  maxLength={120}
                  onChange={(e) =>
                    update(item.key, (i) => ({ ...i, name: e.target.value, source: "user" }))
                  }
                  className="min-h-11 rounded-lg border border-stone-400 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-[6rem_1fr] gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor={`${id}-amount`} className="text-sm font-medium">
                    {m.item.amount}
                  </label>
                  <input
                    id={`${id}-amount`}
                    inputMode="decimal"
                    value={item.amountText}
                    onChange={(e) => {
                      const text = e.target.value;
                      const n = parseDecimal(text);
                      update(item.key, (i) =>
                        n && n > 0 && n <= 2000
                          ? { ...rescaleItem(i, n), amountText: text, source: "user" }
                          : { ...i, amountText: text, portion_amount: 0 },
                      );
                    }}
                    className="min-h-11 rounded-lg border border-stone-400 px-3 py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={`${id}-unit`} className="text-sm font-medium">
                    {m.item.unit}
                  </label>
                  <select
                    id={`${id}-unit`}
                    value={item.portion_unit}
                    onChange={(e) =>
                      update(item.key, (i) => ({
                        ...i,
                        portion_unit: e.target.value as PortionUnit,
                        source: "user",
                      }))
                    }
                    className="min-h-11 rounded-lg border border-stone-400 bg-white px-2 py-2"
                  >
                    {PORTION_UNIT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="text-sm text-stone-700">
                {fmt(m.item.summary, {
                  kcal: formatNumber(Math.round(mid.kcal)),
                  protein: formatNumber(mid.protein),
                  carbs: formatNumber(mid.carbs),
                  fat: formatNumber(mid.fat),
                })}
              </p>
              <details open={item.source === "user" && item.ai_item_index === null}>
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-emerald-900 underline">
                  {m.item.editValues}
                </summary>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  {MACROS.map(([macro, label]) => (
                    <div key={`${macro}-${item.portion_amount}`} className="flex flex-col gap-1">
                      <label htmlFor={`${id}-${macro}`} className="text-sm">
                        {label}
                      </label>
                      <input
                        id={`${id}-${macro}`}
                        inputMode="decimal"
                        defaultValue={formatNumber(
                          Math.round(((item[`${macro}_low`] + item[`${macro}_high`]) / 2) * 10) /
                            10,
                        )}
                        onBlur={(e) => {
                          const n = parseDecimal(e.target.value);
                          if (n === null || n < 0) return;
                          update(item.key, (i) => ({
                            ...i,
                            [`${macro}_low`]: n,
                            [`${macro}_high`]: n,
                            source: "user",
                          }));
                        }}
                        className="min-h-11 rounded-lg border border-stone-400 px-3 py-2"
                      />
                    </div>
                  ))}
                </div>
                <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={item.b12_rich}
                    onChange={(e) =>
                      update(item.key, (i) => ({ ...i, b12_rich: e.target.checked }))
                    }
                    className="size-4 accent-emerald-800"
                  />
                  {m.item.b12}
                </label>
              </details>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((i) => i.key !== item.key))}
                className="min-h-11 self-start text-sm text-red-800 underline"
                aria-label={fmt(m.item.remove, {
                  name: item.name || `${m.item.name} ${index + 1}`,
                })}
              >
                {t.app.delete}
              </button>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => setItems((prev) => [...prev, emptyItem()])}
        className="min-h-11 rounded-lg border border-dashed border-stone-500 bg-white px-4 py-2 font-medium"
      >
        + {m.addItem}
      </button>

      <p className="rounded-xl bg-stone-100 p-3 text-sm" aria-live="polite">
        <strong>{m.mealTotal}:</strong>{" "}
        {fmt(m.item.summary, {
          kcal: formatNumber(Math.round(total.kcal)),
          protein: formatNumber(Math.round(total.protein)),
          carbs: formatNumber(Math.round(total.carbs)),
          fat: formatNumber(Math.round(total.fat)),
        })}
      </p>

      {error ? <Alert kind="error">{error}</Alert> : null}

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => router.push("/hoy")}
          className="min-h-11 rounded-lg border border-stone-400 bg-white px-4 py-2 font-medium"
        >
          {m.cancel}
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={pending}
          className="min-h-11 rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white disabled:opacity-70"
        >
          {pending ? m.saving : m.save}
        </button>
      </div>
    </div>
  );
}
