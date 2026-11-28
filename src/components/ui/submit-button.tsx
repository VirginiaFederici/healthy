"use client";

import type { ButtonHTMLAttributes } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  pending: boolean;
  pendingLabel: string;
  variant?: "primary" | "secondary";
}

export function SubmitButton({
  pending,
  pendingLabel,
  children,
  variant = "primary",
  className,
  ...rest
}: Props) {
  const styles =
    variant === "primary"
      ? "bg-emerald-800 text-white hover:bg-emerald-900"
      : "border border-stone-400 bg-white text-stone-900 hover:bg-stone-100";
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={`min-h-11 rounded-lg px-4 py-2 text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:opacity-70 ${styles} ${className ?? ""}`}
      {...rest}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
