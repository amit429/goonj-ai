import type { Metadata } from "next";
import { GoalsStep } from "@/components/onboarding/goals-step";
import { GOAL_OPTIONS } from "@/lib/onboarding/catalogue";
import { emptyGoals, goalsSchema, nicheChoicesSchema, type FirstRead, type Goals } from "@/lib/onboarding/schemas";
import { capabilities } from "@/server/capabilities";
import { db } from "@/server/db";
import { guardStep } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Your goals" };

// Finding the top creators of a niche reads several accounts one by one.
export const maxDuration = 60;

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

  // The real top creators of the niches they chose; found client-side (it takes a while) when not ready yet.
  const chosen = nicheChoicesSchema.safeParse(profile.niches);
  const order = { main: 0, side: 1, try: 2 } as const;
  const key = (chosen.success ? [...chosen.data].sort((a, b) => order[a.role] - order[b.role]) : []).map((n) => n.id).slice(0, 3).join(",");
  const stored = read?.topCreators;
  const initialCreators = stored && stored.nicheIds.join(",") === key && stored.creators.length ? stored.creators : null;
  const watching = await db.competitor.findMany({
    where: { userId: user.id },
    select: { account: { select: { username: true } } },
  });
  const initialWatch = watching.length
    ? watching.map((w) => w.account.username)
    : (initialCreators ?? []).slice(0, 3).map((c) => c.username);

  return <GoalsStep engine={capabilities.speech} initialGoals={initialGoals} initialCreators={initialCreators} initialWatch={initialWatch} />;
}
