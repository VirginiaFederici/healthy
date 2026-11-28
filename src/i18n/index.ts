import { es } from "./es";

/** Current UI strings. Only Spanish for now; English will be added with the same shape. */
export const t = es;

/** Fills {placeholders}. Unknown placeholders are left as-is so missing values are visible. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

const numberFormat = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
export const formatNumber = (n: number) => numberFormat.format(n);
