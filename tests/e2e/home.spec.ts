import { expect, test } from "@playwright/test";

async function openDemo(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/);
}

test.describe("home dashboard", () => {
  test("desktop shows the design's cards with the sample creator's numbers", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop layout");
    await openDemo(page);

    // Home opens on the last 30 days.
    await expect(page.getByRole("heading", { name: /Here.s what moved in the last 30 days/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Last 30 days/ })).toBeVisible();
    for (const label of ["Followers", "Avg reel views", "Engagement rate", "Saves"]) {
      await expect(page.getByRole("heading", { name: label, exact: true })).toBeVisible();
    }
    await expect(page.getByText("48,210")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reel views by day" })).toBeVisible();
    await expect(page.getByText(/drove \d+% of the month/)).toBeVisible();
    await expect(page.getByText("IST · last 30 days")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Best time to post" })).toBeVisible();
    await expect(page.getByText("Peak window")).toBeVisible();
    await expect(page.getByText("No trackers yet")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ideas pipeline" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Brand deals" })).toBeVisible();

    // Chart period tabs and the stat-card range.
    await page.getByRole("tab", { name: "90D" }).click();
    await expect(page.getByRole("heading", { name: "Reel views by week" })).toBeVisible();
    await page.getByRole("button", { name: /Last 30 days/ }).click();
    await page.getByRole("menuitemradio", { name: "Last 7 days" }).click();
    await expect(page).toHaveURL(/range=7/);
    await expect(page.getByRole("heading", { name: /Here.s what moved this week/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reel views by day" })).toBeVisible();
  });

  test("export downloads a CSV of the period's posts", async ({ page, isMobile }) => {
    test.skip(isMobile, "export lives in the desktop header");
    await openDemo(page);
    const response = await page.request.get("/api/export/posts?range=30");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    const csv = await response.text();
    expect(csv.split("\n")[0]).toContain("posted_at_ist,type,caption,views");
    expect(csv.split("\n").length).toBeGreaterThan(5);
  });

  test("phone shows the week card and the For you feed", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone layout");
    await openDemo(page);
    // The design's phone home: greeting, the dark "Last 7 days" card, four shortcuts, the For you feed.
    await expect(page.getByText("Last 7 days", { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(page.getByText(/followers/).first()).toBeVisible();
    for (const chip of ["Brain dump", "Top hooks", "Plan week", "Log a deal"]) await expect(page.getByRole("button", { name: chip }).or(page.getByRole("link", { name: chip }))).toBeVisible();
    await expect(page.getByRole("heading", { name: "For you" })).toBeVisible();
    await expect(page.getByText("Breakout")).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeVisible();
    for (const tab of ["Home", "Insights", "Calendar", "Deals"]) await expect(nav.getByText(tab, { exact: true })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Talk to Goonj" })).toBeVisible();
    // The desktop black bar is not on a phone.
    await expect(page.getByText("Ask this page anything").filter({ visible: true })).toHaveCount(0);
  });

  test("New voice note is a working button that starts the microphone", async ({ page, isMobile }) => {
    test.skip(!!isMobile, "laptop header");
    await openDemo(page);
    const button = page.getByRole("button", { name: "New voice note" });
    await expect(button).toBeEnabled();
    await button.click();
    // The black bar starts listening, or says why it cannot (no microphone in the test browser).
    await expect(page.getByText(/Listening|Microphone|Didn't catch|can't record|Voice needs/).first()).toBeVisible({ timeout: 10_000 });
  });
});
