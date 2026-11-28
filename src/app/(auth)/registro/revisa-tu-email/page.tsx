import type { Metadata } from "next";
import { fmt, t } from "@/i18n";

export const metadata: Metadata = { title: t.auth.signup.checkEmailTitle };

export default async function CheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold">{t.auth.signup.checkEmailTitle}</h1>
      <p>{fmt(t.auth.signup.checkEmailBody, { email: email ?? t.auth.email.toLowerCase() })}</p>
    </>
  );
}
