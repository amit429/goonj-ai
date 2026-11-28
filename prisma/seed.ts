/**
 * Seeds the sample data the app needs to run with no keys.
 * Idempotent: safe to run on every `docker compose up`.
 *
 * Runs outside Next.js (via `prisma db seed`), so it builds its own client
 * instead of importing the server-only modules in src/server.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEMO_ACCOUNT } from "../src/lib/demo";

const connectionString =
  process.env.DIRECT_URL || process.env.DATABASE_URL || "postgresql://goonj:goonj@localhost:5433/goonj";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function seedDemoUser() {
  const user = await db.user.upsert({
    where: { email: DEMO_ACCOUNT.email },
    update: { name: DEMO_ACCOUNT.name, isDemo: true },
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
  const existing = await db.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });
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

async function main() {
  const demo = await seedDemoUser();
  console.log(`✓ demo user ready: ${demo.email}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
