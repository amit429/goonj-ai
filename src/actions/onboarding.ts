"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { handleError, parseHandle } from "@/lib/instagram/handle";
import { MAX_SPOKEN_CHARS } from "@/lib/voice/limits";
import { describeProviderError, ProviderError, type IgProfile } from "@/lib/instagram/types";
import {
  goalsSchema,
  nicheChoicesSchema,
  pillarsSchema,
  type FirstRead,
  type Goals,
  type NicheChoice,
} from "@/lib/onboarding/schemas";
import { db } from "@/server/db";
import { providerForHandle, providerForSource, SAMPLE_OWN_ACCOUNTS } from "@/server/instagram";
import { syncAccount, upsertProfile } from "@/server/instagram/sync";
import { analyseThemes, basicRead, bestWindow } from "@/server/onboarding/first-read";
import { allocate, type NicheCreator } from "@/lib/niche/rank";
import { discoverNicheCreators } from "@/server/niche/discover";
import {
  advanceTo,
  completeOnboarding,
  getCreatorProfile,
  mergeFirstRead,
} from "@/server/onboarding/service";
import { countFilled, goalsFromSpeech, handleFromSpeech, nichesFromSpeech } from "@/server/onboarding/speech";
import { getCurrentUser } from "@/server/session";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string; sampleHandles?: readonly string[] };

async function userOrRedirect() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/onboarding");
  return user;
}

// ─── Step 2: Instagram ──────────────────────────────────────────────────────

export type AccountPreview = {
  username: string;
  fullName: string | null;
  city: string | null;
  biography: string | null;
  followers: number;
  mediaCount: number;
  accountType: string;
  source: "sample" | "hiker";
  thumbnails: (string | null)[];
};

function accountTypeOf(profile: IgProfile) {
  if (profile.category && /creator|blogger|artist|public figure/i.test(profile.category)) return "Creator";
  return profile.isBusiness ? "Business" : "Personal";
}

export async function lookupInstagram(input: string): Promise<Result<{ preview: AccountPreview }>> {
  await userOrRedirect();
  const parsed = parseHandle(input);
  if (!parsed.ok) return { ok: false, error: handleError(parsed) };

  const provider = providerForHandle(parsed.username);
  if (!provider) {
    return {
      ok: false,
      error: describeProviderError("UNAVAILABLE"),
      sampleHandles: SAMPLE_OWN_ACCOUNTS,
    };
  }

  try {
    const profile = await provider.getProfile(parsed.username);
    if (profile.isPrivate) return { ok: false, error: describeProviderError("PRIVATE") };
    const recent = await provider.listReels(profile.igUserId, { limit: 6 }).catch(() => []);
    return {
      ok: true,
      preview: {
        username: profile.username,
        fullName: profile.fullName,
        city: profile.city,
        biography: profile.biography,
        followers: profile.followers,
        mediaCount: profile.mediaCount,
        accountType: accountTypeOf(profile),
        source: provider.source,
        thumbnails: Array.from({ length: 6 }, (_, i) => recent[i]?.thumbnailUrl ?? null),
      },
    };
  } catch (error) {
    if (error instanceof ProviderError) {
      console.warn("[onboarding] lookup failed", error.code, error.message);
      const offerSamples = error.code === "UNAUTHORIZED" || error.code === "OUT_OF_BALANCE";
      return {
        ok: false,
        error: describeProviderError(error.code),
        ...(offerSamples ? { sampleHandles: SAMPLE_OWN_ACCOUNTS } : {}),
      };
    }
    console.error("[onboarding] lookup failed", error);
    return { ok: false, error: describeProviderError("UPSTREAM") };
  }
}

export async function handleFromVoice(text: string): Promise<Result<{ username: string }>> {
  await userOrRedirect();
  const username = await handleFromSpeech(z.string().max(500).parse(text));
  return username ? { ok: true, username } : { ok: false, error: "Couldn't catch a handle in that. Try spelling it out." };
}

export async function confirmInstagram(username: string): Promise<Result<object>> {
  const user = await userOrRedirect();
  const parsed = parseHandle(username);
  if (!parsed.ok) return { ok: false, error: handleError(parsed) };

  const provider = providerForHandle(parsed.username);
  if (!provider) return { ok: false, error: describeProviderError("UNAVAILABLE") };
  try {
    const profile = await provider.getProfile(parsed.username);
    const account = await upsertProfile(db, provider, profile);
    await db.creatorProfile.update({
      where: { userId: user.id },
      data: { ownAccountId: account.id, firstRead: Prisma.DbNull },
    });
    await advanceTo(user.id, "profile");
  } catch (error) {
    const code = error instanceof ProviderError ? error.code : "UPSTREAM";
    return { ok: false, error: describeProviderError(code) };
  }
  redirect("/onboarding/profile");
}

// ─── Step 3: Read profile (one action per stage, run in order) ──────────────

const STAGES = ["posts", "themes", "rhythm"] as const;
export type ReadStage = (typeof STAGES)[number];

export async function runReadStage(stage: ReadStage): Promise<Result<{ firstRead: FirstRead }>> {
  const user = await userOrRedirect();
  z.enum(STAGES).parse(stage);

  const profile = await getCreatorProfile(user.id);
  const account = profile.ownAccount;
  if (!account) return { ok: false, error: "Pick your Instagram account first." };
  const provider = providerForSource(account.source);
  if (!provider) return { ok: false, error: describeProviderError("UNAVAILABLE") };

  try {
    const posts = () =>
      db.post.findMany({ where: { accountId: account.id }, orderBy: { takenAt: "desc" }, take: 90 });

    switch (stage) {
      case "posts": {
        const igProfile = await provider.getProfile(account.username);
        await syncAccount(db, provider, igProfile, { reels: 30, grid: 24 });
        return { ok: true, firstRead: await mergeFirstRead(user.id, basicRead(await posts())) };
      }
      case "themes": {
        const list = await posts();
        const read = basicRead(list);
        const themes = await analyseThemes(
          { username: account.username, biography: account.biography },
          list,
          read.topPosts,
        );
        return { ok: true, firstRead: await mergeFirstRead(user.id, themes) };
      }
      case "rhythm": {
        return { ok: true, firstRead: await mergeFirstRead(user.id, { bestWindow: bestWindow(await posts()) }) };
      }
    }
  } catch (error) {
    console.error(`[onboarding] read stage ${stage} failed`, error);
    const code = error instanceof ProviderError ? error.code : "UPSTREAM";
    return { ok: false, error: describeProviderError(code) };
  }
}

// ─── Step 5: the top creators of the user's niches ──────────────────────────

/**
 * The real top creators of the niches the user chose (main first), ranked by
 * median views — not "accounts similar to yours". Cached by niche, so most
 * users cost no requests; the user's own result is kept on their profile.
 */
export async function discoverTopCreators(): Promise<Result<{ creators: NicheCreator[]; nicheIds: string[] }>> {
  const user = await userOrRedirect();
  const profile = await getCreatorProfile(user.id);
  const account = profile.ownAccount;
  if (!account) return { ok: false, error: "Pick your Instagram account first." };

  const chosen = nicheChoicesSchema.safeParse(profile.niches);
  const order = { main: 0, side: 1, try: 2 } as const;
  const nicheIds = (chosen.success ? [...chosen.data].sort((a, b) => order[a.role] - order[b.role]) : []).map((n) => n.id);
  if (nicheIds.length === 0) return { ok: false, error: "Choose at least one niche first." };

  const stored = (profile.firstRead as FirstRead | null)?.topCreators;
  const key = nicheIds.slice(0, 3).join(",");
  if (stored && stored.nicheIds.join(",") === key && stored.creators.length) return { ok: true, creators: stored.creators, nicheIds: stored.nicheIds };

  const provider = providerForSource(account.source);
  if (!provider) return { ok: false, error: describeProviderError("UNAVAILABLE") };

  try {
    const exclude = new Set([account.username]);
    const picked = new Map<string, NicheCreator>();
    const leftovers: NicheCreator[] = [];
    for (const { nicheId, limit } of allocate(nicheIds)) {
      const { creators } = await discoverNicheCreators({ provider, nicheId, exclude });
      for (const c of creators.slice(0, limit)) picked.set(c.username, c);
      leftovers.push(...creators.slice(limit));
    }
    // A niche with few creators leaves slots free; fill them from the others' next best.
    for (const c of leftovers.sort((a, b) => b.medianViews - a.medianViews)) {
      if (picked.size >= 10) break;
      if (!picked.has(c.username)) picked.set(c.username, c);
    }
    const creators = [...picked.values()].sort((a, b) => b.medianViews - a.medianViews).slice(0, 10);
    if (creators.length) await mergeFirstRead(user.id, { topCreators: { nicheIds: nicheIds.slice(0, 3), creators } });
    return { ok: true, creators, nicheIds: nicheIds.slice(0, 3) };
  } catch (error) {
    console.error("[onboarding] niche discovery failed", error);
    return { ok: false, error: describeProviderError(error instanceof ProviderError ? error.code : "UPSTREAM") };
  }
}

export async function finishReadProfile(): Promise<void> {
  const user = await userOrRedirect();
  await advanceTo(user.id, "niche");
  redirect("/onboarding/niche");
}

// ─── Step 4: Niche ──────────────────────────────────────────────────────────

export async function nichesFromVoice(text: string): Promise<Result<{ niches: NicheChoice[]; pillars: string[] }>> {
  await userOrRedirect();
  const result = await nichesFromSpeech(z.string().max(MAX_SPOKEN_CHARS).parse(text));
  if (!result.niches.length && !result.pillars.length) {
    return { ok: false, error: "Couldn't match a niche in that. Try naming the topics you make." };
  }
  return { ok: true, ...result };
}

const saveNichesSchema = z.object({ niches: nicheChoicesSchema.min(1, "Pick at least one niche"), pillars: pillarsSchema });

export async function saveNiches(input: z.input<typeof saveNichesSchema>): Promise<Result<object>> {
  const user = await userOrRedirect();
  const parsed = saveNichesSchema.safeParse(input);
  if (!parsed.success) {
    // Our own schema messages are written for people; anything else gets a generic line.
    const issue = parsed.error.issues[0];
    const friendly = issue?.code === "custom" || /pillar|niche/i.test(issue?.message ?? "");
    return { ok: false, error: friendly && issue ? issue.message : "Some of your picks didn't look right. Check them and try again." };
  }

  await db.creatorProfile.update({
    where: { userId: user.id },
    data: {
      niches: parsed.data.niches as unknown as Prisma.InputJsonValue,
      pillars: parsed.data.pillars as unknown as Prisma.InputJsonValue,
    },
  });
  await advanceTo(user.id, "goals");
  redirect("/onboarding/goals");
}

// ─── Step 5: Goals ──────────────────────────────────────────────────────────

export async function goalsFromVoice(
  text: string,
): Promise<Result<{ goals: Partial<Goals>; cleaned: string; filled: number }>> {
  await userOrRedirect();
  const { goals, cleaned } = await goalsFromSpeech(z.string().max(MAX_SPOKEN_CHARS).parse(text));
  const filled = countFilled(goals);
  if (!filled) return { ok: false, error: "Couldn't pick out any answers from that. Try tapping instead." };
  return { ok: true, goals, cleaned, filled };
}

const saveGoalsSchema = z.object({
  goals: goalsSchema,
  watch: z.array(z.string().regex(/^[a-z0-9._]{1,30}$/)).max(10),
});

export async function saveGoals(input: z.input<typeof saveGoalsSchema>): Promise<Result<object>> {
  const user = await userOrRedirect();
  const parsed = saveGoalsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Some answers didn't look right. Check and try again." };

  const profile = await getCreatorProfile(user.id);
  const account = profile.ownAccount;
  const similar = ((profile.firstRead as FirstRead | null)?.topCreators?.creators ?? [])
    .filter((c) => parsed.data.watch.includes(c.username))
    .map((c) => ({ username: c.username, fullName: c.fullName, followers: c.followers, igUserId: c.igUserId }));

  await db.creatorProfile.update({
    where: { userId: user.id },
    data: { goals: parsed.data.goals as unknown as Prisma.InputJsonValue },
  });

  // Save the creators they chose to watch. Sample accounts are synced in full
  // (no cost); live ones are stored from what we already know, synced later.
  if (account) {
    const provider = providerForSource(account.source);
    await db.competitor.deleteMany({ where: { userId: user.id, addedVia: "onboarding" } });
    for (const hit of similar) {
      try {
        let competitorId: string;
        if (account.source === "sample" && provider) {
          const igProfile = await provider.getProfile(hit.username);
          competitorId = (await syncAccount(db, provider, igProfile, { reels: 12, grid: 0 })).id;
        } else {
          const row = await db.instagramAccount.upsert({
            where: { source_username: { source: account.source, username: hit.username } },
            create: {
              source: account.source,
              username: hit.username,
              igUserId: hit.igUserId ?? `pending:${hit.username}`,
              fullName: hit.fullName,
              followers: hit.followers ?? 0,
            },
            update: { fullName: hit.fullName ?? undefined, followers: hit.followers ?? undefined },
          });
          competitorId = row.id;
        }
        await db.competitor.upsert({
          where: { userId_accountId: { userId: user.id, accountId: competitorId } },
          create: { userId: user.id, accountId: competitorId, addedVia: "onboarding" },
          update: {},
        });
      } catch (error) {
        console.warn(`[onboarding] couldn't save competitor @${hit.username}`, error);
      }
    }
  }

  await advanceTo(user.id, "voice");
  redirect("/onboarding/voice");
}

// ─── Step 6: Voice → done ───────────────────────────────────────────────────

export async function finishOnboarding(): Promise<void> {
  const user = await userOrRedirect();
  await completeOnboarding(user.id);
  redirect("/home");
}
