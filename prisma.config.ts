import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma CLI config (migrate, seed, studio).
 *
 * Migrations use DIRECT_URL when set — on Supabase that's the session pooler
 * (port 5432), since the transaction pooler (6543) used by the running app
 * doesn't support the statements migrations need. Locally and in Docker only
 * DATABASE_URL is set, and it's used for both.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url:
      process.env.DIRECT_URL ||
      process.env.DATABASE_URL ||
      "postgresql://goonj:goonj@localhost:5432/goonj",
  },
});
