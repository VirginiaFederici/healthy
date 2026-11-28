import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@/i18n";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: t.auth.signup.title };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">{t.auth.signup.title}</h1>
      <SignupForm />
      <p className="text-center text-sm">
        {t.auth.signup.haveAccount}{" "}
        <Link href="/ingresar" className="font-semibold text-emerald-900 underline">
          {t.auth.signup.loginLink}
        </Link>
      </p>
    </>
  );
}
