/**
 * Migrates and seeds the live (Supabase) database from your machine.
 *
 *   pnpm db:live:setup
 *
 * Reads SUPABASE_DATABASE_URL and SUPABASE_DIRECT_URL from .env, so the
 * local DATABASE_URL never has to be swapped by hand.
 */
import "dotenv/config";
import { execSync } from "node:child_process";

const pooled = process.env.SUPABASE_DATABASE_URL;
const direct = process.env.SUPABASE_DIRECT_URL;

if (!pooled || !direct) {
  console.error("Set SUPABASE_DATABASE_URL and SUPABASE_DIRECT_URL in .env first.");
  process.exit(1);
}

const run = (command: string) =>
  execSync(command, {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: pooled, DIRECT_URL: direct },
  });

run("pnpm prisma migrate deploy");
run("pnpm prisma db seed");
console.log("✓ live database is migrated and seeded");
