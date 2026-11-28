import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile/profile-form";
import { t } from "@/i18n";
import { getProfile, requireUser } from "@/lib/auth";
import { HOME_PATH } from "@/lib/routes";

export const metadata: Metadata = { title: t.onboarding.title };

export default async function OnboardingPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (profile?.onboarding_completed_at) redirect(HOME_PATH);
  return (
    <>
      <h1 className="text-2xl font-bold">{t.onboarding.title}</h1>
      <p>{t.onboarding.intro}</p>
      <ProfileForm defaults={{ cooking_ability: "no_cocino" }} submitLabel={t.onboarding.submit} />
    </>
  );
}
