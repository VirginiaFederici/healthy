import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/app/(auth)/actions";
import { Alert } from "@/components/ui/alert";
import { t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";

export const metadata: Metadata = { title: t.settings.title };

const linkClass =
  "flex min-h-12 items-center rounded-lg border border-stone-300 bg-white px-4 font-medium outline-none focus-visible:ring-2 focus-visible:ring-emerald-700";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ guardado?: string }>;
}) {
  const { guardado } = await searchParams;
  const { user } = await requireOnboardedUser();
  return (
    <>
      <h1 className="text-2xl font-bold">{t.settings.title}</h1>
      {guardado ? (
        <Alert kind="success">{t.settings.profileSaved}</Alert>
      ) : null}
      <p className="text-sm text-stone-700">{user.email}</p>
      <ul className="flex flex-col gap-2">
        <li>
          <Link href="/perfil" className={linkClass}>
            {t.settings.profile}
          </Link>
        </li>
        <li>
          <Link href="/objetivos" className={linkClass}>
            {t.settings.targets}
          </Link>
        </li>
        <li>
          <span className={`${linkClass} text-stone-500`} aria-disabled="true">
            {t.settings.exportData} · {t.settings.comingSoon}
          </span>
        </li>
        <li>
          <span className={`${linkClass} text-stone-500`} aria-disabled="true">
            {t.settings.deleteAccount} · {t.settings.comingSoon}
          </span>
        </li>
      </ul>
      <form action={logout}>
        <button
          type="submit"
          className="min-h-11 w-full rounded-lg border border-stone-400 bg-white px-4 py-2 font-semibold"
        >
          {t.auth.logout}
        </button>
      </form>
    </>
  );
}
