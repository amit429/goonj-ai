/** Compiles the main routes before the tests start, so the first tests don't time out on a cold dev server. */
export default async function globalSetup() {
  const base = process.env.E2E_BASE_URL ?? "http://localhost:3100";
  for (const path of ["/api/health", "/login", "/signup", "/", "/home", "/ask", "/onboarding"]) {
    await fetch(`${base}${path}`, { redirect: "manual" }).catch(() => {});
  }
}
