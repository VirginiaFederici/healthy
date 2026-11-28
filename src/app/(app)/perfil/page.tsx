import type { Metadata } from "next";
import { ProfileForm } from "@/components/profile/profile-form";
import { t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";

export const metadata: Metadata = { title: t.settings.profile };

export default async function ProfilePage() {
  const { profile } = await requireOnboardedUser();
  return (
    <>
      <h1 className="text-2xl font-bold">{t.settings.profile}</h1>
      <ProfileForm
        submitLabel={t.app.save}
        defaults={{
          ...profile,
          height_cm: profile.height_cm === null ? null : Number(profile.height_cm),
          weight_kg: profile.weight_kg === null ? null : Number(profile.weight_kg),
        }}
      />
    </>
  );
}
