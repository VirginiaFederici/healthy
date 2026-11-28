import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { t } from "@/i18n";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t.auth.login.title };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold">{t.auth.login.title}</h1>
      {error === "link" ? <Alert kind="error">{t.auth.login.linkError}</Alert> : null}
      <LoginForm next={next} />
      <p className="text-center text-sm">
        {t.auth.login.noAccount}{" "}
        <Link href="/registro" className="font-semibold text-emerald-900 underline">
          {t.auth.login.signupLink}
        </Link>
      </p>
    </>
  );
}
