import { expect, test, type Page } from "@playwright/test";

async function openAsk(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/);
  await page.goto("/ask");
}

async function typeQuestion(page: Page, text: string) {
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByPlaceholder("Type your question…").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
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
  await expect(page.getByText("Saved")).toBeVisible();
});

test("questions for flows still being built say so honestly", async ({ page }) => {
  await openAsk(page);
  await typeQuestion(page, "Number two ka 30 second script Hinglish mein");
  await expect(page.getByText("Writing is coming soon")).toBeVisible({ timeout: 30_000 });
});
