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

/** Sample brand deals for the demo creator, like the design's pipeline. Skipped if the demo account already has deals. */
async function seedDemoDeals(userId: string) {
  if ((await db.deal.count({ where: { userId } })) > 0) return 0;
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);
  const dateOnly = (offset: number) => new Date(`${new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)}T00:00:00Z`);
  const contact = async (brand: string, name: string, role: string) =>
    db.dealContact.upsert({ where: { userId_brandKey_name: { userId, brandKey: brand.toLowerCase().replace(/[^a-z0-9]/g, ""), name } }, create: { userId, brand, brandKey: brand.toLowerCase().replace(/[^a-z0-9]/g, ""), name, role, lastContactOn: dateOnly(-1) }, update: {} });
  const priya = await contact("boAt", "Priya S.", "Brand marketing");
  const ankit = await contact("Zostel", "Ankit R.", "Partnerships");
  const neha = await contact("Cleartrip", "Neha K.", "Influencer marketing");

  const make = (brand: string, d: Omit<Prisma.DealUncheckedCreateInput, "userId" | "brand" | "brandKey">) =>
    db.deal.create({ data: { userId, brand, brandKey: brand.toLowerCase().replace(/[^a-z0-9]/g, ""), ...d } });

  await make("Wildcraft", { step: "lead", scope: "Bag review", source: "inbound", warmth: "warm", updatedAt: day(-1), notes: "Came in on DM." });
  await make("Ixigo", { step: "lead", scope: "Ask sent", source: "outbound", warmth: "cold", updatedAt: day(-5) });
  await make("Zostel", { step: "talks", scope: "2 reels", feeInr: 40_000, feeMaxInr: 45_000, source: "inbound", warmth: "warm", contactId: ankit.id, nextAction: "reply", nextActionOn: dateOnly(3) });
  await make("Cleartrip", { step: "talks", scope: "1 reel + story", feeInr: 40_000, source: "outbound", warmth: "warm", contactId: neha.id, nextAction: "call", nextActionOn: dateOnly(5) });
  const boat = await make("boAt", {
    step: "draft", title: "Airdopes travel edit", scope: "1 reel + 2 stories", feeInr: 60_000, source: "inbound", warmth: "warm", contactId: priya.id,
    usageRights: "30 days, organic + paid", exclusivity: "No audio brands, 15 days", paymentTerms: "50% advance, balance in 30 days", confirmedAt: day(-4),
  });
  await db.dealPayment.createMany({ data: [
    { dealId: boat.id, kind: "advance", amountInr: 30_000, status: "received", receivedOn: dateOnly(-3) },
    { dealId: boat.id, kind: "balance", amountInr: 30_000, status: "invoiced", invoiceNo: "016", invoicedOn: dateOnly(-1), dueOn: dateOnly(20) },
  ] });
  await db.dealMilestone.createMany({ data: [
    { dealId: boat.id, title: "Script approved by brand", done: true, doneOn: dateOnly(-1), dueOn: dateOnly(-1), position: 0 },
    { dealId: boat.id, title: "Reel draft", dueOn: dateOnly(3), position: 1 },
    { dealId: boat.id, title: "2 stories", dueOn: dateOnly(11), position: 2 },
    { dealId: boat.id, title: "Go live + share insights", dueOn: dateOnly(11), position: 3 },
  ] });
  await db.dealEvent.createMany({ data: [
    { dealId: boat.id, userId, at: day(-5), kind: "created", text: "Added by voice: “boAt ne 60K offer kiya, 1 reel 2 stories”", said: "boAt ne 60K offer kiya, 1 reel 2 stories" },
    { dealId: boat.id, userId, at: day(-3), kind: "payment", text: "₹30,000 advance received" },
    { dealId: boat.id, userId, at: day(-1), kind: "milestone", text: "Brand approved script v2" },
  ] });
  const uber = await make("Uber", { step: "confirmed", scope: "1 reel", feeInr: 55_000, source: "outbound", warmth: "hot", confirmedAt: day(-6), nextAction: "shoot", nextActionOn: dateOnly(13) });
  await db.dealEvent.create({ data: { dealId: uber.id, userId, at: day(-6), kind: "stage", text: "Moved to Confirmed" } });
  const mama = await make("Mamaearth", { step: "live", scope: "1 reel", feeInr: 45_000, source: "inbound", confirmedAt: day(-20) });
  await db.dealPayment.create({ data: { dealId: mama.id, kind: "full", amountInr: 45_000, status: "invoiced", invoiceNo: "015", invoicedOn: dateOnly(-2) } });
  await make("Skybags", { step: "paid", scope: "1 reel", feeInr: 40_000, source: "inbound", confirmedAt: day(-45), closedAt: day(-17) }).then((d) => db.dealPayment.create({ data: { dealId: d.id, kind: "full", amountInr: 40_000, status: "received", receivedOn: dateOnly(-17) } }));
  await make("Swiggy", { step: "paid", scope: "Story set", feeInr: 30_000, source: "outbound", confirmedAt: day(-40), closedAt: day(-26) }).then((d) => db.dealPayment.create({ data: { dealId: d.id, kind: "full", amountInr: 30_000, status: "received", receivedOn: dateOnly(-26) } }));
  await make("Nykaa", { step: "lost", scope: "1 reel", feeInr: 35_000, closedAt: day(-20), lostReason: "Went with a bigger creator" });
  await make("Lenskart", { step: "lost", scope: "2 reels", closedAt: day(-33), lostReason: "Budget freeze" });
  await make("Decathlon", { step: "lost", scope: "1 reel", closedAt: day(-12), lostReason: "No reply after the second follow-up" });
  return 12;
}

/** Planned posts and shoots for the demo creator, spread over the next two weeks. Skipped if there are some already. */
async function seedDemoCalendar(userId: string) {
  if ((await db.calendarEvent.count({ where: { userId } })) > 0) return 0;
  const today = new Date(Date.now() + 5.5 * 3600_000);
  const at = (offset: number, hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset, h, m) - 5.5 * 3600_000);
  };
  const rows: { kind: "post" | "shoot" | "other"; title: string; startsAt: Date; durationMin?: number; format?: string; location?: string; note?: string }[] = [
    { kind: "post", title: "Train hacks part 3", startsAt: at(1, "19:30"), format: "Reel", note: "script ready" },
    { kind: "shoot", title: "Shoot: Goa myths B-roll", startsAt: at(2, "16:00"), durationMin: 120, location: "Baga beach" },
    { kind: "post", title: "Goa series #2 — “₹300 shack food”", startsAt: at(2, "19:30"), format: "Reel", note: "script ready · Hinglish" },
    { kind: "post", title: "Goa series #3 — “Goa myths”", startsAt: at(5, "19:00"), format: "Reel" },
    { kind: "shoot", title: "Shoot: Hostel food part 2", startsAt: at(6, "10:00"), durationMin: 180, location: "Old Delhi" },
    { kind: "post", title: "Goa series #4 — budget breakdown", startsAt: at(9, "19:00"), format: "Reel" },
    { kind: "other", title: "Call Rohan about the drone", startsAt: at(3, "11:00"), durationMin: 30 },
    { kind: "post", title: "Story set: packing list", startsAt: at(12, "18:00"), format: "Story" },
  ];
  await db.calendarEvent.createMany({ data: rows.map((r) => ({ userId, kind: r.kind, title: r.title, startsAt: r.startsAt, durationMin: r.durationMin ?? null, format: r.format ?? "", location: r.location ?? "", note: r.note ?? "" })) });
  return rows.length;
}

async function main() {
  const demo = await seedDemoUser();
  const profile = await seedDemoProfile(demo.id);
  console.log(`✓ demo user ready: ${demo.email}`);
  const deals = await seedDemoDeals(demo.id);
  console.log(deals ? `✓ ${deals} sample brand deals` : "✓ brand deals already there");
  const events = await seedDemoCalendar(demo.id);
  console.log(events ? `✓ ${events} sample calendar events` : "✓ calendar events already there");
  console.log(`✓ @${DEMO_ACCOUNT.handle}: ${profile.posts} posts, ${profile.competitors} tracked competitors`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
