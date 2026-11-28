import type { PortionUnit } from "@/lib/ai/meal-schema";
import type { LowHigh } from "./ranges";

/**
 * Hand-portion equivalences (product domain rules). Ranges, because hands differ.
 * Used for labels ("1 palma ≈ 100–120 g") and to turn hand portions into grams.
 */
export type FoodKind = "protein" | "starch" | "vegetables" | "nuts" | "oats" | "fat" | "yogurt";

export const HAND_PORTION_GRAMS: Record<FoodKind, { unit: PortionUnit; grams: LowHigh }> = {
  protein: { unit: "palm", grams: { low: 100, high: 120 } }, // cooked meat/chicken/fish
  starch: { unit: "fist", grams: { low: 140, high: 180 } }, // ~1 cup cooked rice/potato/legumes/pasta
  vegetables: { unit: "fist", grams: { low: 60, high: 100 } }, // ~1 cup; 2 fists ≈ 2 cups
  nuts: { unit: "cupped_hand", grams: { low: 20, high: 30 } },
  oats: { unit: "cupped_hand", grams: { low: 40, high: 50 } }, // raw
  fat: { unit: "thumb", grams: { low: 12, high: 15 } }, // ~1 tablespoon oil
  yogurt: { unit: "pot", grams: { low: 170, high: 200 } },
};

export function gramsForPortions(kind: FoodKind, amount: number): LowHigh {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("amount must be >= 0");
  const { grams } = HAND_PORTION_GRAMS[kind];
  return { low: grams.low * amount, high: grams.high * amount };
}

/** Spanish label for an amount of a unit: 1 → "1 palma", 1.5 → "1½ palmas", 0.5 → "½ palma". */
const UNIT_NAMES: Record<PortionUnit, [singular: string, plural: string]> = {
  palm: ["palma", "palmas"],
  fist: ["puño", "puños"],
  cupped_hand: ["mano ahuecada", "manos ahuecadas"],
  thumb: ["pulgar", "pulgares"],
  pot: ["pote", "potes"],
  unit: ["unidad", "unidades"],
  gram: ["g", "g"],
};

export function formatAmount(n: number): string {
  const whole = Math.floor(n);
  const frac = Math.round((n - whole) * 4) / 4;
  const fracText = { 0: "", 0.25: "¼", 0.5: "½", 0.75: "¾", 1: "" }[frac] ?? "";
  const wholeText = frac === 1 ? String(whole + 1) : whole === 0 && fracText ? "" : String(whole);
  return `${wholeText}${fracText}` || "0";
}

export function portionLabel(amount: number, unit: PortionUnit): string {
  if (unit === "gram") return `${Math.round(amount)} g`;
  const [one, many] = UNIT_NAMES[unit];
  return `${formatAmount(amount)} ${amount > 0 && amount <= 1 ? one : many}`;
}

export const PORTION_UNIT_OPTIONS: ReadonlyArray<{ value: PortionUnit; label: string }> = [
  { value: "palm", label: "Palma (carne, pollo, pescado)" },
  { value: "fist", label: "Puño (arroz, papa, fideos, verduras)" },
  { value: "cupped_hand", label: "Mano ahuecada (frutos secos, avena)" },
  { value: "thumb", label: "Pulgar (aceite, manteca)" },
  { value: "pot", label: "Pote de yogur" },
  { value: "unit", label: "Unidad (huevo, fruta, lata)" },
  { value: "gram", label: "Gramos" },
];
