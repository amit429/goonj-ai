import "dotenv/config";
import { Client } from "pg";

/**
 * Deletes the throwaway accounts the auth tests create (e2e.*@example.com),
 * so test runs never leave data behind — locally or on the hosted database.
 * Sessions and login methods go with them (ON DELETE CASCADE).
 *
 * The shared demo account is cleaned too: whatever this run saved to it (ideas, plans, to-dos,
 * hooks, Ask threads) is removed, so repeated runs never pile up copies. Only rows created
 * since the run started are touched, so the demo's own data is never affected.
 */
export default async function globalTeardown() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return;

  const client = new Client({ connectionString });
  try {
    await client.connect();
    const { rowCount } = await client.query(
      "DELETE FROM users WHERE email LIKE 'e2e.%@example.com'",
    );
    if (rowCount) console.log(`[teardown] removed ${rowCount} test user(s)`);

    const since = process.env.E2E_RUN_STARTED;
    if (since) {
      const removed: string[] = [];
      for (const table of ["ideas", "plans", "todos", "saved_hooks", "threads"]) {
        const res = await client.query(
          `DELETE FROM ${table} WHERE user_id IN (SELECT id FROM users WHERE is_demo) AND created_at >= $1`,
          [since],
        );
        if (res.rowCount) removed.push(`${res.rowCount} ${table}`);
      }
      if (removed.length) console.log(`[teardown] cleared from the demo account: ${removed.join(", ")}`);
    }
  } catch (error) {
    console.warn("[teardown] could not clean up test users:", (error as Error).message);
  } finally {
    await client.end().catch(() => {});
  }
}
