import { expect, test, type Page } from "@playwright/test";

const uniqueEmail = () => `e2e.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).first().click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
}

test.describe("authentication", () => {
  test("protected pages send signed-out visitors to login and back", async ({ page }) => {
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login\?next=%2Fhome/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });

  test("sign up with email starts onboarding, then signs out", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Your name").fill("Riya Test");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill("a-strong-password");
    await page.getByRole("button", { name: "Create account" }).click();

    // New accounts start onboarding; they can sign out from there.
    await expect(page).toHaveURL(/\/onboarding\/instagram/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("sign-up form explains what's wrong", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Tell us your name")).toBeVisible();
    await expect(page.getByText("That doesn't look like an email address")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  });

  test("wrong password shows a clear error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("kabir@demo.goonj.app");
    await page.getByLabel("Password").fill("definitely-wrong");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("That email and password don't match.")).toBeVisible();
  });

  test("try the demo opens the sample creator's workspace", async ({ page, request }) => {
    const health = await (await request.get("/api/health")).json();

    await page.goto("/");
    await page.getByRole("button", { name: /Try the demo/ }).click();
    await expect(page).toHaveURL(/\/home/);
    // Desktop greets "Good evening, Kabir"; the phone header splits it over two lines.
    await expect(page.getByText(/Good (morning|afternoon|evening)/).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText(/Kabir/).filter({ visible: true }).first()).toBeVisible();

    // The banner shows only when a live service is missing its key.
    const banner = page.getByText("Key not set: running on sample data").filter({ visible: true });
    if (health.mode === "live") await expect(banner).toBeHidden();
    else await expect(banner).toBeVisible();
  });

  test("signed-in users skip the login page", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Try the demo/ }).click();
    await expect(page).toHaveURL(/\/home/);
    await page.goto("/login");
    await expect(page).toHaveURL(/\/home/);
    await signOut(page);
  });
});
