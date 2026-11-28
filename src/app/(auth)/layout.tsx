import type { ReactNode } from "react";
import { Disclaimer } from "@/components/disclaimer";
import { t } from "@/i18n";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <main
        id="contenido"
        className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-10"
      >
        <p className="text-center text-2xl font-bold text-emerald-900">{t.app.name}</p>
        {children}
      </main>
      <Disclaimer />
    </div>
  );
}
