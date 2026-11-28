import type { ReactNode } from "react";

/** Status message announced by screen readers. */
export function Alert({
  kind,
  children,
}: {
  kind: "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles = {
    error: "border-red-700 bg-red-50 text-red-900",
    success: "border-emerald-700 bg-emerald-50 text-emerald-900",
    info: "border-sky-700 bg-sky-50 text-sky-900",
  }[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2 text-sm ${styles}`}
    >
      {children}
    </div>
  );
}
