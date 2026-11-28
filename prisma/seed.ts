/**
 * Seeds the sample data the app needs to run with no keys.
 * Idempotent: safe to run on every `docker compose up`. Re-running refreshes
 * the sample posts so their dates stay relative to today.
 *
 * Runs outside Next.js (via `prisma db seed`), so it builds its own client
 * and only imports modules without server-only guards.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { basicRead, bestWindow } from "../src/lib/insights/profile-stats";
import { DEMO_ACCOUNT } from "../src/lib/demo";
import type { FirstRead, Goals, NicheChoice, Pillar } from "../src/lib/onboarding/schemas";
import { SampleProvider } from "../src/server/instagram/provider";
import { sampleSuggestions } from "../src/server/instagram/sample-data";
import { syncAccount } from "../src/server/instagram/sync";

const connectionString =
  process.env.DIRECT_URL || process.env.DATABASE_URL || "postgresql://goonj:goonj@localhost:5433/goonj";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const provider = new SampleProvider();

const KABIR_COMPETITORS = ["tripwithriya", "punewanderer", "chaloharsh", "ghumakkad.girl", "neha.backpacks"];

const json = (value: unknown) => value as Prisma.InputJsonValue;

async function seedDemoUser() {
  const user = await db.user.upsert({
    where: { email: DEMO_ACCOUNT.email },
    update: { name: DEMO_ACCOUNT.name, isDemo: true, onboardedAt: new Date() },
    create: {
      name: DEMO_ACCOUNT.name,
      email: DEMO_ACCOUNT.email,
      emailVerified: true,
      isDemo: true,
      preferredLang: "hinglish",
      onboardedAt: new Date(),
    },
  });

  // Email + password login for the demo account ("credential" provider).
  const existing = await db.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
  if (!existing) {
    await db.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: await hashPassword(DEMO_ACCOUNT.password),
      },
    });
  }
  return user;
}

/** Kabir's page, fully read — as if he had finished onboarding. */
async function seedDemoProfile(userId: string) {
  const own = await syncAccount(db, provider, await provider.getProfile(DEMO_ACCOUNT.handle));
  const posts = await db.post.findMany({ where: { accountId: own.id }, orderBy: { takenAt: "desc" } });
  const stats = basicRead(posts);
  const top = stats.topPosts[0];

  const firstRead: FirstRead = {
    ...stats,
    summary: {
      text: `You're a budget travel creator with a strong food side.${top ? ` "${top.title}" did ${top.ratio}× your usual views.` : ""}`,
      highlights: ["budget travel", "food"],
    },
    themes: [
      { label: "Budget travel", share: 41 },
      { label: "Street & hostel food", share: 27 },
      { label: "Travel hacks & money", share: 18 },
      { label: "Vlogs & humour", share: 14 },
    ],
    pillars: [
      "₹5K / ₹10K trip breakdowns",
      "Hostel & dhaba food rankings",
      "Train and bus booking hacks",
      "Myths vs reality at tourist spots",
      "Money tips for students who travel",
    ],
    language: { primary: "Hinglish", detail: "Hinglish (82%), English" },
    suggestedNiches: [
      { id: "travel", role: "main" },
      { id: "food", role: "side" },
    ],
    bestWindow: bestWindow(posts),
    similar: sampleSuggestions(DEMO_ACCOUNT.handle).map(({ username, fullName, followers, label, igUserId }) => ({
      username,
      fullName,
      followers,
      label,
      igUserId,
    })),
    analysedWith: "rules",
  };

  const niches: NicheChoice[] = [
    { id: "travel", role: "main" },
    { id: "food", role: "side" },
    { id: "finance", role: "try" },
  ];
  const pillars: Pillar[] = firstRead.pillars!.map((label, i) => ({ label, selected: i < 4 }));
  const goals: Goals = {
    priorities: ["Grow followers", "Get brand deals"],
    followerGoal: "100K",
    cadence: "4–5 a week",
    languages: ["Hinglish", "English"],
    audience: ["18–24", "Tier 2–3", "Students"],
    brandCategories: ["Travel & OTA", "Fintech / BFSI", "Tech & gadgets"],
  };

  const data = {
    ownAccountId: own.id,
    onboardingStep: "done" as const,
    firstRead: json(firstRead),
    niches: json(niches),
    pillars: json(pillars),
    goals: json(goals),
  };
  await db.creatorProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });

  for (const username of KABIR_COMPETITORS) {
    const competitor = await syncAccount(db, provider, await provider.getProfile(username), { reels: 12, grid: 0 });
    await db.competitor.upsert({
      where: { userId_accountId: { userId, accountId: competitor.id } },
      create: { userId, accountId: competitor.id, addedVia: "onboarding" },
      update: {},
    });
  }
  return { posts: posts.length, competitors: KABIR_COMPETITORS.length };
}

async function main() {
  const demo = await seedDemoUser();
  const profile = await seedDemoProfile(demo.id);
  console.log(`✓ demo user ready: ${demo.email}`);
  console.log(`✓ @${DEMO_ACCOUNT.handle}: ${profile.posts} posts, ${profile.competitors} tracked competitors`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
