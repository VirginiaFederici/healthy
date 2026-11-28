import type { Metadata } from "next";
import { PhotoFlow } from "@/components/meals/photo-flow";
import { t } from "@/i18n";
import { requireOnboardedUser } from "@/lib/auth";
import { serverEnv } from "@/lib/env.server";
import { aiCallsToday, remaining } from "@/lib/meals/limits";
import { mealTypeForHour } from "@/lib/meals/schema";
import { localDate } from "@/lib/time";

export const metadata: Metadata = { title: t.meals.newTitle };

function localHour(timeZone: string) {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(
      new Date(),
    ),
  );
}

export default async function NewMealPage({
  searchParams,
}: {
  searchParams: Promise<{ manual?: string }>;
}) {
  const { manual } = await searchParams;
  const { user, profile } = await requireOnboardedUser();
  const used = await aiCallsToday(
    user.id,
    "photo_estimate",
    localDate(new Date(), profile.timezone),
  );
  return (
    <>
      <h1 className="text-2xl font-bold">{t.meals.newTitle}</h1>
      <PhotoFlow
        initialRemaining={remaining(serverEnv().PHOTO_ANALYSIS_DAILY_LIMIT, used)}
        defaultMealType={mealTypeForHour(localHour(profile.timezone))}
        startManual={manual === "1"}
      />
    </>
  );
}
