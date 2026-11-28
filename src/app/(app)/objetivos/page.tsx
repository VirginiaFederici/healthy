import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";
import { proteinAboveEvidence } from "@/lib/nutrition/targets";
import { createClient } from "@/lib/supabase/server";
import { resetTargets } from "@/lib/targets/actions";
import { TargetsForm } from "./targets-form";

export const metadata: Metadata = { title: t.targets.title };

export default async function TargetsPage({
  searchParams,
}: {
  searchParams: Promise<{ bienvenida?: string; guardado?: string }>;
}) {
  const { bienvenida, guardado } = await searchParams;
  const { user, profile } = await requireOnboardedUser();
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("targets")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <>
      <h1 className="text-2xl font-bold">{t.targets.title}</h1>
      {bienvenida ? <Alert kind="success">{t.targets.welcome}</Alert> : null}
      {guardado ? <Alert kind="success">{t.targets.saved}</Alert> : null}
      <p>{t.targets.intro}</p>
      {row ? (
        <>
          <p className="text-sm font-medium text-stone-700">
            {row.source === "user" ? t.targets.userBadge : t.targets.computedBadge}
          </p>
          <TargetsForm
            key={row.updated_at}
            row={row}
            proteinHigh={proteinAboveEvidence(row.protein_g_max, Number(profile.weight_kg))}
          />
          {row.source === "user" ? (
            <form action={resetTargets}>
              <button
                type="submit"
                className="min-h-11 w-full rounded-lg border border-stone-400 bg-white px-4 py-2 font-medium"
              >
                {t.targets.resetToComputed}
              </button>
            </form>
          ) : null}
        </>
      ) : null}
    </>
  );
}
