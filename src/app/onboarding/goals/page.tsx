import type { Metadata } from "next";
import { GoalsStep } from "@/components/onboarding/goals-step";
import { GOAL_OPTIONS } from "@/lib/onboarding/catalogue";
import { emptyGoals, goalsSchema, type FirstRead, type Goals } from "@/lib/onboarding/schemas";
import { capabilities } from "@/server/capabilities";
import { db } from "@/server/db";
import { guardStep } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Your goals" };

export default async function GoalsPage() {
  const user = await requireUser();
  const profile = await guardStep(user.id, "goals");
  const read = profile.firstRead as FirstRead | null;

  const saved = goalsSchema.safeParse(profile.goals);
  const hasSaved = saved.success && Object.values(saved.data).some((v) => (Array.isArray(v) ? v.length : v));
  // First visit: start from the language we heard in their captions.
  const heard = read?.language?.primary as Goals["languages"][number] | undefined;
  const initialGoals: Goals = hasSaved
    ? saved.data
    : { ...emptyGoals, languages: heard && GOAL_OPTIONS.languages.includes(heard) ? [heard] : [] };

  const similar = read?.similar ?? [];
  const watching = await db.competitor.findMany({
    where: { userId: user.id },
    select: { account: { select: { username: true } } },
  });
  const initialWatch = watching.length
    ? watching.map((w) => w.account.username)
    : similar.slice(0, 2).map((s) => s.username);

  return <GoalsStep engine={capabilities.speech} initialGoals={initialGoals} similar={similar} initialWatch={initialWatch} />;
}
