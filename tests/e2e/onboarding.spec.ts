import { expect, test } from "@playwright/test";

const uniqueEmail = () => `e2e.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;

// Runs with or without keys: the bundled sample creator is always read from sample data.
test.describe("onboarding", () => {
  test.describe.configure({ timeout: 120_000 });

  test("a new creator goes from sign-up through every step to Home", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Your name").fill("Onboarding Test");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password", { exact: true }).fill("Strong-Pass#2026");
    await page.getByRole("button", { name: "Create account" }).click();

    // New users can't reach the workspace before onboarding.
    await expect(page).toHaveURL(/\/onboarding\/instagram/);
    await page.goto("/home");
    await expect(page).toHaveURL(/\/onboarding\/instagram/);

    // Step 2 — Instagram
    await page.getByLabel("Instagram handle or profile link").fill("instagram.com/kabir.onthego");
    await page.getByRole("button", { name: "Find" }).click();
    await expect(page.getByText("Found it")).toBeVisible();
    await expect(page.getByText("@kabir.onthego").first()).toBeVisible();
    await page.getByRole("button", { name: "Yes, that’s me" }).click();

    // Step 3 — Read profile (all four stages run, then Continue unlocks)
    await expect(page).toHaveURL(/\/onboarding\/profile/);
    await expect(page.getByRole("heading", { name: "Here's your first read." })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText("Top posts vs your median")).toBeVisible();
    await page.getByRole("button", { name: /Continue/ }).click();

    // Step 4 — Niche: suggestions are pre-selected
    await expect(page).toHaveURL(/\/onboarding\/niche/);
    await expect(page.getByRole("heading", { name: "Your mix" })).toBeVisible();
    await page.getByRole("button", { name: /Fitness & health/ }).click();
    await expect(page.getByRole("heading", { name: "Your mix" }).locator("..").getByText("Fitness & health")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 5 — Goals: the top creators of the chosen niches, ranked, never the user's own account
    await expect(page).toHaveURL(/\/onboarding\/goals/);
    await expect(page.getByRole("heading", { name: "Top creators in your niche" })).toBeVisible();
    await expect(page.getByText(/Ranked by median views over their last 12 reels/)).toBeVisible();
    await expect(page.getByRole("button", { name: /^(Watch|Stop watching) @/ }).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("median views").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "@kabir.onthego" })).toHaveCount(0);
    await page.getByRole("button", { name: "Grow followers" }).click();
    await page.getByRole("button", { name: "100K" }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 6 — Voice, then Home
    await expect(page).toHaveURL(/\/onboarding\/voice/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "Now just talk." })).toBeVisible();
    await page.getByRole("button", { name: "Go to my home" }).click();
    await expect(page).toHaveURL(/\/home/);
    await expect(page.getByText(/Onboarding/).filter({ visible: true }).first()).toBeVisible();

    // Finished users skip onboarding.
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/home/);
  });

  test("handles that can't exist get a clear message", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Your name").fill("Handle Test");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password", { exact: true }).fill("Strong-Pass#2026");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding\/instagram/);

    await page.getByLabel("Instagram handle or profile link").fill("kabir on the go");
    await page.getByRole("button", { name: "Find" }).click();
    await expect(page.getByText("Handles can't have spaces. Did you mean @kabironthego?")).toBeVisible();

    await page.getByLabel("Instagram handle or profile link").fill("https://www.instagram.com/reel/C9xAbc/");
    await page.getByRole("button", { name: "Find" }).click();
    await expect(page.getByText("That's a link to a post.")).toBeVisible();
  });
});
