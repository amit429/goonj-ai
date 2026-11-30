import "dotenv/config";
import { Client } from "pg";

/** When this run started, by the database's own clock, so the teardown can remove what the run added to the demo account. */
async function markRunStart() {
  if (!process.env.DATABASE_URL) return;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const { rows } = await client.query("SELECT now() AS t");
    process.env.E2E_RUN_STARTED = new Date(rows[0].t).toISOString();
  } catch {
    // Without a start time the teardown leaves the demo account alone.
  } finally {
    await client.end().catch(() => {});
  }
}

/** Compiles the main routes before the tests start, so the first tests don't time out on a cold dev server. */
export default async function globalSetup() {
  await markRunStart();
  const base = process.env.E2E_BASE_URL ?? "http://localhost:3100";
  for (const path of ["/api/health", "/login", "/signup", "/", "/home", "/ask", "/onboarding"]) {
    await fetch(`${base}${path}`, { redirect: "manual" }).catch(() => {});
  }
}
