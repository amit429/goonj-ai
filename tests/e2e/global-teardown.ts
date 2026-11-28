import "dotenv/config";
import { Client } from "pg";

/**
 * Deletes the throwaway accounts the auth tests create (e2e.*@example.com),
 * so test runs never leave data behind — locally or on the hosted database.
 * Sessions and login methods go with them (ON DELETE CASCADE).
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
  } catch (error) {
    console.warn("[teardown] could not clean up test users:", (error as Error).message);
  } finally {
    await client.end().catch(() => {});
  }
}
