import type { Metadata } from "next";
import { t } from "@/i18n";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: t.auth.forgot.title };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">{t.auth.forgot.title}</h1>
      <p>{t.auth.forgot.body}</p>
      <ForgotForm />
    </>
  );
}
