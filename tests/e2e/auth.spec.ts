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
    await page.getByLabel("Password", { exact: true }).fill("Strong-Pass#2026");
    await page.getByRole("button", { name: "Create account" }).click();

    // New accounts start onboarding; they can sign out from there.
    await expect(page).toHaveURL(/\/onboarding\/instagram/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("sign-up form explains what's wrong", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password", { exact: true }).fill("Strong-Pass#2026");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText("Tell us your name")).toBeVisible();
    await expect(page.getByText("That doesn't look like an email address")).toBeVisible();
  });

  test("the password list shows what is filled and what is still missing, and gates the button", async ({ page }) => {
    await page.goto("/signup");
    const list = page.getByText("Your password needs").locator("..").locator("..");
    const create = page.getByRole("button", { name: "Create account" });
    const pw = page.getByLabel("Password", { exact: true });
    const met = (label: string) => list.locator("li", { hasText: label });

    // Nothing typed: everything is still needed, and the button waits.
    await expect(list.locator("li[data-met=true]")).toHaveCount(0);
    await expect(create).toBeDisabled();

    // "kabir" has lowercase letters and nothing else.
    await pw.fill("kabir");
    await expect(met("A lowercase letter")).toHaveAttribute("data-met", "true");
    await expect(met("At least 10 characters")).toHaveAttribute("data-met", "false");
    await expect(met("A capital letter")).toHaveAttribute("data-met", "false");
    await expect(met("A digit")).toHaveAttribute("data-met", "false");
    await expect(met("A symbol")).toHaveAttribute("data-met", "false");

    // Each rule turns green when it is met.
    await pw.fill("Kabir12345");
    await expect(met("At least 10 characters")).toHaveAttribute("data-met", "true");
    await expect(met("A capital letter")).toHaveAttribute("data-met", "true");
    await expect(met("A digit")).toHaveAttribute("data-met", "true");
    await expect(met("A symbol")).toHaveAttribute("data-met", "false");
    await expect(create).toBeDisabled();

    // Spaces are not allowed.
    await pw.fill("Kabir 12345!");
    await expect(met("No spaces")).toHaveAttribute("data-met", "false");
    await expect(create).toBeDisabled();

    await pw.fill("Kabir#12345");
    await expect(list.locator("li[data-met=false]")).toHaveCount(0);
    await expect(page.getByText("Strong")).toBeVisible();
    await expect(create).toBeEnabled();

    // Show and hide what was typed.
    await expect(pw).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pw).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(pw).toHaveAttribute("type", "password");
  });

  test("the login password also shows its list once typing starts, but never blocks a sign-in", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("Password format")).toHaveCount(0);
    await page.getByLabel("Password", { exact: true }).fill("short");
    await expect(page.getByText("Password format")).toBeVisible();
    await expect(page.getByText("At least 10 characters").locator("..")).toHaveAttribute("data-met", "false");
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  });

  test("wrong password shows a clear error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("kabir@demo.goonj.app");
    await page.getByLabel("Password", { exact: true }).fill("definitely-wrong");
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
