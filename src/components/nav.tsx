"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/i18n";

const ITEMS = [
  { href: "/hoy", label: t.nav.today },
  { href: "/progreso", label: t.nav.progress },
  { href: "/objetivos", label: t.nav.targets },
  { href: "/ajustes", label: t.nav.settings },
] as const;

export function Nav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label={t.nav.label}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-300 bg-white pb-[env(safe-area-inset-bottom)] md:static md:border-b md:border-t-0 md:pb-0"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 items-center justify-center text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-700 ${
                  active ? "font-bold text-emerald-900" : "text-stone-700"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
