import { expect, test } from "@playwright/test";

test.describe("Landing page", () => {
  test("tells the story: headline, every section, no pricing", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Know what's working.");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Plan what's next.");
    for (const h of ["Before one reel is shot, a creator types for hours", "One voice note. Everything filed.", "Every job behind the camera, in one place", "Everything a creator types today, now said", "Built to be right, not just fast", "Live today, and what's coming next"]) {
      await expect(page.getByRole("heading", { name: h })).toBeAttached();
    }
    await expect(page.getByText(/pricing|per month|₹499/i)).toHaveCount(0);
    await expect(page).toHaveTitle(/Know what's working/);
  });

  test("how it works steps through the flow, and the showcase switches screens", async ({ page, isMobile }) => {
    await page.goto("/#how");
    await page.getByRole("button", { name: /It routes the work/ }).click();
    await expect(page.getByText("what did you mean?").first()).toBeVisible();
    await page.getByRole("button", { name: /You check it/ }).click();
    await expect(page.getByText("Goonj understood").last()).toBeVisible();
    await page.locator("#features").scrollIntoViewIfNeeded();
    await page.getByRole("tab", { name: "Brand deals" }).click();
    await expect(page.getByRole("img", { name: "Goonj Brand deals screen" })).toBeVisible();
    await expect(page.getByText("Zostel ne 45K pe haan bola, draft 16 Dec").first()).toBeVisible();
    if (!isMobile) await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Features" })).toBeVisible();
  });

  test("the demo button signs straight into the sample creator", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Try the demo — no sign-up/ }).first().click();
    await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });
    // Signed in, the landing page offers the workspace instead.
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Open your workspace/ }).first()).toBeVisible();
  });

  test("nothing scrolls sideways, and reduced motion gets a still picture of the flow", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (const y of [0, 2000, 4000, 7000, 10000]) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(200);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await expect(page.getByRole("img", { name: /You speak, Goonj cleans it up/ })).toBeAttached();
  });
});
