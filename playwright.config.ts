import { defineConfig, devices } from "@playwright/test";

/**
 * Where the tests run:
 * - default: an isolated server on :3100 in DATA_MODE=sample — no Gemini or
 *   HikerAPI calls, so test runs never spend API credits
 * - E2E_BASE_URL=<url>: an existing deployment (e.g. the live site), on purpose
 */
const SAMPLE_PORT = 3100;
const external = process.env.E2E_BASE_URL;
const baseURL = external ?? `http://localhost:${SAMPLE_PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  fullyParallel: true,
  // The dev server is busiest while pages compile for the first time; assertions get room for that.
  expect: { timeout: 10_000 },
  // The dev server compiles pages on demand; too many workers makes logins time out.
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: external
    ? undefined
    : {
        command: `pnpm next dev --port ${SAMPLE_PORT}`,
        url: `${baseURL}/api/health`,
        reuseExistingServer: true,
        timeout: 120_000,
        env: {
          NEXT_DIST_DIR: ".next-e2e",
          DATA_MODE: "sample",
          BETTER_AUTH_URL: baseURL,
        },
      },
});
