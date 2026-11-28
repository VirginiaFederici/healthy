import type { Metadata } from "next";
import { t } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: t.auth.reset.title };

export default async function ResetPasswordPage() {
  // Reached through the recovery link, which signs the user in first (/auth/confirm).
  await requireUser();
  return (
    <>
      <h1 className="text-xl font-semibold">{t.auth.reset.title}</h1>
      <ResetForm />
    </>
  );
}
