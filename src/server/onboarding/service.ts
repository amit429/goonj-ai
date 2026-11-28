import "server-only";
import { redirect } from "next/navigation";
import { Prisma, type OnboardingStep } from "@/generated/prisma/client";
import type { FirstRead } from "@/lib/onboarding/schemas";
import { db } from "../db";

/** Order of the steps after the account is created. */
export const STEP_ORDER: OnboardingStep[] = ["instagram", "profile", "niche", "goals", "voice", "done"];

export const stepIndex = (step: OnboardingStep) => STEP_ORDER.indexOf(step);
export const stepPath = (step: OnboardingStep) => (step === "done" ? "/home" : `/onboarding/${step}`);

/**
 * The user's creator profile, created on first visit. Race-safe: parallel
 * renders for a brand-new user may both try to create it, so a unique
 * violation just means another request won — read theirs.
 */
export async function getCreatorProfile(userId: string) {
  const find = () => db.creatorProfile.findUnique({ where: { userId }, include: { ownAccount: true } });
  const existing = await find();
  if (existing) return existing;
  try {
    return await db.creatorProfile.create({ data: { userId }, include: { ownAccount: true } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const created = await find();
      if (created) return created;
    }
    throw error;
  }
}

export async function isOnboarded(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { onboardedAt: true } });
  return Boolean(user?.onboardedAt);
}

/**
 * Lets users revisit earlier steps but never skip ahead.
 * Returns the profile so the page doesn't load it twice.
 */
export async function guardStep(userId: string, step: OnboardingStep) {
  const profile = await getCreatorProfile(userId);
  if (profile.onboardingStep === "done" && (await isOnboarded(userId))) redirect("/home");
  if (stepIndex(step) > stepIndex(profile.onboardingStep)) redirect(stepPath(profile.onboardingStep));
  return profile;
}

/** Moves the user forward to `step` (never backwards). */
export async function advanceTo(userId: string, step: OnboardingStep) {
  const profile = await getCreatorProfile(userId);
  if (stepIndex(step) <= stepIndex(profile.onboardingStep)) return profile;
  return db.creatorProfile.update({ where: { userId }, data: { onboardingStep: step } });
}

export async function mergeFirstRead(userId: string, patch: Partial<FirstRead>): Promise<FirstRead> {
  const profile = await getCreatorProfile(userId);
  const next = { ...((profile.firstRead as FirstRead | null) ?? {}), ...patch } as FirstRead;
  await db.creatorProfile.update({
    where: { userId },
    data: { firstRead: next as unknown as Prisma.InputJsonValue },
  });
  return next;
}

export async function completeOnboarding(userId: string) {
  await db.$transaction([
    db.creatorProfile.update({ where: { userId }, data: { onboardingStep: "done" } }),
    db.user.update({ where: { id: userId }, data: { onboardedAt: new Date() } }),
  ]);
}
