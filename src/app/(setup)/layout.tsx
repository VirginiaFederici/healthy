import type { ReactNode } from "react";
import { Disclaimer } from "@/components/disclaimer";

export default function SetupLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <main id="contenido" className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-8">
        {children}
      </main>
      <Disclaimer />
    </div>
  );
}
