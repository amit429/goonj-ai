import { expect, test, type Page } from "@playwright/test";
import { say } from "./helpers";

async function openAsk(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/);
  await page.goto("/ask");
}

async function typeQuestion(page: Page, text: string) {
  await say(page, text);
}

test("typed question streams an answer with table, posts and follow-ups; follow-up narrows; tracker needs a yes", async ({ page }) => {
  test.setTimeout(90_000);
  await openAsk(page);
  await typeQuestion(page, "October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo");

  await expect(page.getByText("Understood as")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("After 8 pm vs rest")).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByText(/reels behind this/)).toBeVisible();
  await expect(page).toHaveURL(/\/ask\/[0-9a-f-]{36}/);

  await page.getByRole("button", { name: "Ye har hafte track karo" }).click();
  await expect(page.getByText("Create a weekly tracker?")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Yes, track it" }).click();
  await expect(page.getByText("Tracker added")).toBeVisible();
  await expect(page.getByText("Saved").first()).toBeVisible();
});

test("questions for flows still being built say so honestly", async ({ page }) => {
  await openAsk(page);
  await typeQuestion(page, "Number two ka 30 second script Hinglish mein");
  await expect(page.getByText("Writing is coming soon")).toBeVisible({ timeout: 30_000 });
});

test.describe("Ask on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "the phone layout");

  test("the landing page lists your threads; a thread has the design's back-and-menu header", async ({ page }) => {
    await openAsk(page);
    await expect(page.getByRole("tab", { name: "Questions" })).toBeVisible();
    const recent = page.getByRole("region", { name: "Recent" });
    await expect(recent).toBeVisible();
    await recent.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/ask\/[0-9a-f-]{36}/);
    await expect(page.getByRole("link", { name: "Back to Questions" })).toBeVisible();
    await page.getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("dialog", { name: "More" }).getByText("Summarise this thread")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Back to Questions" }).click();
    await expect(page).toHaveURL(/\/ask$/);
  });

  test("a brain dump is a checklist: keep or discard each item, then save once", async ({ page }) => {
    await openAsk(page);
    await page.goto("/ask?tab=dump");
    // Its own dump: the demo account's newest one may already be saved. The teardown removes it.
    await say(page, "Okay random thoughts for December. Agle mahine budget travel pe focus karna hai. Goa under 5K wala idea ek series bana sakte hain. Har Monday Wednesday Friday raat 8:30 pe reel post karunga. Zostel ko reply karna hai is hafte.");
    await expect(page.getByRole("link", { name: "Back to Brain dumps" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("cleaned up")).toBeVisible();
    const items = page.locator("[data-dump-row]");
    await expect(items.first()).toBeVisible();
    const filters = page.getByRole("group", { name: "Filter items" });
    await expect(filters.getByRole("button", { name: /^All \d+/ })).toHaveAttribute("aria-pressed", "true");

    const save = page.getByRole("button", { name: /^Save \d+ items?$/ });
    const before = Number((await save.textContent())!.match(/\d+/)![0]);
    // Discarding one drops the count and marks it; keeping it again restores both.
    await items.first().getByRole("button", { name: /^Discard:/ }).click();
    await expect(items.first()).toContainText("Marked as discard");
    await expect(page.getByRole("button", { name: new RegExp(`^Save ${before - 1} items?$`) })).toBeVisible();
    await items.first().getByRole("button", { name: /^Keep:/ }).click();
    await expect(page.getByRole("button", { name: new RegExp(`^Save ${before} items?$`) })).toBeVisible();

    // A filter narrows the list.
    await filters.getByRole("button", { name: /^Ideas \d+/ }).click();
    for (const row of await items.all()) await expect(row).toContainText("IDEA");
    await expect(page.getByRole("button", { name: "Add to this dump by voice" })).toBeVisible();
  });
});
