import type { ReactNode } from "react";
import { Disclaimer } from "@/components/disclaimer";
import { Nav } from "@/components/nav";
import { requireOnboardedUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  await requireOnboardedUser();
  return (
    <div className="flex min-h-full flex-1 flex-col pb-20 md:pb-0">
      <Nav />
      <main id="contenido" className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-6">
        {children}
      </main>
      <Disclaimer />
    </div>
  );
}
