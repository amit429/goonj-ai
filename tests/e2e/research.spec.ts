import { expect, test, type Page } from "@playwright/test";

async function openResearch(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });
  await page.goto("/research");
}

async function say(page: Page, text: string) {
  // The page takes over the voice bar once it has loaded; typing before that would go to Ask.
  if (!page.url().includes("/ask")) await expect(page.getByText("Ask this page anything")).toHaveCount(0); // Ask itself keeps the default bar
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByRole("textbox", { name: /./ }).last().fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** Remove every brief these tests made, and the ideas made from them, so the shared demo account stays as it was. */
async function cleanUp(page: Page) {
  await page.goto("/research");
  for (let i = 0; i < 30; i++) {
    // Wait for the page itself: counting the list before it has arrived would end the clean-up early.
    await expect(page.getByRole("complementary", { name: "Your briefs" })).toBeVisible();
    const first = page.getByRole("complementary", { name: "Your briefs" }).getByRole("link").filter({ hasNot: page.getByText("New research") }).nth(0);
    const items = page.getByRole("complementary", { name: "Your briefs" }).locator("li a");
    if ((await items.count()) === 0) break;
    await items.first().click();
    await page.getByRole("button", { name: "Delete", exact: true }).first().click({ timeout: 15_000 }).catch(() => {});
    await page.waitForURL(/\/research(\?|$)/, { timeout: 15_000 }).catch(() => {});
    void first;
  }
  await page.goto("/ideas");
  await expect(page.getByRole("heading", { name: "Ideas & scripts", level: 1 })).toBeVisible();
  const mine = page.locator("[data-idea]").filter({ hasText: /^(Explained:|One thing creators miss:)/ });
  while (await mine.count()) {
    await mine.first().getByRole("button", { name: /^Options for/ }).click();
    await page.getByRole("menuitem", { name: "Delete idea" }).click();
    await page.waitForTimeout(400);
  }
}

test.describe("Web research", () => {
  // These share the demo account's briefs and clean up after themselves, so they run one at a time.
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Built for the web layout; mobile has its own screens");

  test("the home explains itself, offers examples and has the three tabs", async ({ page }) => {
    await openResearch(page);
    await expect(page.getByRole("heading", { name: "Web research" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ask anything about content and the market" })).toBeVisible();
    for (const t of ["Briefs", "Saved", "Scheduled"]) await expect(page.getByRole("tab", { name: new RegExp(`^${t}`) })).toBeVisible();
    await expect(page.getByRole("button", { name: /Top 10 food creators in Pune/ })).toBeVisible();
    await page.getByRole("tab", { name: /^Saved/ }).click();
    await expect(page).toHaveURL(/tab=saved/);
    await expect(page.getByText("Briefs you save to your library show up here.")).toBeVisible();
    await page.getByRole("tab", { name: /^Scheduled/ }).click();
    await expect(page.getByText(/re-run monthly show up here/)).toBeVisible();
  });

  test("a web question: a labelled sample brief with sources, actions, save and schedule", async ({ page }) => {
    test.setTimeout(150_000);
    await openResearch(page);
    try {
      await cleanUp(page);
      await page.goto("/research");
      await page.getByRole("button", { name: /Brands 50K wale travel creators/ }).click();
      await expect(page).toHaveURL(/\/research\/[0-9a-f-]{36}/, { timeout: 30_000 });
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });

      // No key: it's a bundled sample, and says so everywhere. No invented figures: placeholders.
      await expect(page.getByText("Sample brief: illustrative, not real research")).toBeVisible();
      await expect(page.getByRole("region", { name: "Short answer" })).toContainText("₹[low]–₹[high]");
      await expect(page.getByRole("region", { name: "Short answer" }).getByRole("link", { name: "Source 1" })).toBeVisible();
      await expect(page.getByRole("region", { name: "Key points" })).toBeVisible();
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByRole("region", { name: "Sources" })).toContainText("sample, not a real source");
      // A citation jumps to its source.
      await page.getByRole("region", { name: "Short answer" }).getByRole("link", { name: "Source 1" }).first().click();
      await expect(page).toHaveURL(/#source-1/);

      // Ask next runs a new brief with this one as context.
      await expect(page.getByRole("heading", { name: "Ask next" })).toBeVisible();

      // Save, and it appears under Saved with a matching URL.
      await page.getByRole("button", { name: "Save to Library" }).click();
      await expect(page.getByRole("button", { name: "Saved to Library" })).toBeVisible();
      await page.getByRole("tab", { name: /^Saved/ }).click();
      await expect(page).toHaveURL(/tab=saved/);
      await expect(page.getByRole("complementary", { name: "Your briefs" }).getByRole("link", { name: /50K wale travel creators/ })).toBeVisible();

      // Schedule monthly: shows under Scheduled, with the next date.
      await page.getByRole("button", { name: "Re-run monthly" }).click();
      await expect(page.getByRole("button", { name: /Re-runs monthly · next/ })).toBeVisible();
      await page.getByRole("tab", { name: /^Scheduled/ }).click();
      await expect(page.getByRole("complementary", { name: "Your briefs" }).getByRole("link", { name: /50K wale travel creators/ })).toBeVisible();

      // Turn into ideas: saved to the board and linked back.
      await page.getByRole("button", { name: "Turn into ideas for me" }).click();
      await expect(page.getByRole("status").filter({ hasText: /Saved \d ideas? to your board/ })).toBeVisible({ timeout: 60_000 });
      await expect(page.getByRole("heading", { name: "Linked to" }).locator("..").getByRole("link").first()).toBeVisible();
    } finally {
      await cleanUp(page);
    }
  });

  test("an Instagram question reads creators and reels, says what 'top' means, and needs no go-ahead on sample data", async ({ page }) => {
    test.setTimeout(150_000);
    await openResearch(page);
    try {
      await cleanUp(page);
      await page.goto("/research");
      await page.getByRole("button", { name: /Top 10 food creators in Pune/ }).click();
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });
      await expect(page.getByText(/Instagram data \(sample accounts\)/).first()).toBeVisible();
      const creators = page.locator("#section-creators");
      await expect(creators).toBeVisible();
      await expect(creators).toContainText("Ranked by median views over each creator's last 12 reels");
      await expect(creators).toContainText(/Used \d+ creators and \d+ reels/);
      // Only what was asked for: creators, not reels, hooks or formats.
      await expect(page.locator("#section-top_reels")).toHaveCount(0);
      // Every Instagram statement points at its section.
      await expect(page.getByRole("region", { name: "Short answer" }).getByRole("link", { name: "Instagram data below" }).first()).toBeVisible();
      // No go-ahead card: sample data costs nothing.
      await expect(page.getByRole("region", { name: "Research plan" })).toHaveCount(0);

      // A question about hooks and formats shows those, each saying how it was measured.
      await page.getByRole("link", { name: "New research" }).click();
      await page.getByRole("button", { name: /Fitness niche mein viral hooks aur formats/ }).click();
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });
      await expect(page.locator("#section-hooks")).toContainText("grouped by pattern");
      await expect(page.locator("#section-formats")).toContainText("Length and audio of each reel");
      await expect(page.locator("#section-creators")).toHaveCount(0);
    } finally {
      await cleanUp(page);
    }
  });

  test("talk to a brief: ask for ideas, save it, and ask something new", async ({ page }) => {
    test.setTimeout(150_000);
    await openResearch(page);
    try {
      await cleanUp(page);
      await page.goto("/research");
      await page.getByRole("button", { name: /Instagram ne December mein kya badla/ }).first().click();
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });

      await say(page, "isse mere liye ideas bana do");
      await expect(page.getByRole("status").filter({ hasText: /Saved \d ideas? to your board/ })).toBeVisible({ timeout: 60_000 });
      await say(page, "save karo");
      await expect(page.getByRole("status").filter({ hasText: /Saved to your library/ })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("button", { name: "Saved to Library" })).toBeVisible();

      // Anything else is a new question, researched with this brief as context.
      const before = page.url();
      await say(page, "ASCI rules for paid partnerships");
      await expect(page).toHaveURL(/\/research\/[0-9a-f-]{36}/, { timeout: 30_000 });
      await expect.poll(() => page.url()).not.toBe(before);
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });
      // Asking the same thing again reuses the brief instead of researching twice.
      const here = page.url();
      await say(page, "ASCI rules for paid partnerships");
      await expect.poll(() => page.url(), { timeout: 30_000 }).toBe(here);
    } finally {
      await cleanUp(page);
    }
  });

  test("a market question asked in Ask is handed to Web research, and starts there", async ({ page }) => {
    test.setTimeout(150_000);
    await openResearch(page);
    try {
      await cleanUp(page);
      await page.goto("/ask");
      await say(page, "50K wale fitness creator ko brands kitna dete hain?");
      await expect(page.getByText("This is a research question")).toBeVisible({ timeout: 30_000 });
      await page.getByRole("link", { name: "Research this" }).click();
      await expect(page).toHaveURL(/\/research\/[0-9a-f-]{36}/, { timeout: 30_000 });
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });
    } finally {
      await cleanUp(page);
    }
  });

  test("a question the sample can't answer says so plainly instead of making something up", async ({ page }) => {
    test.setTimeout(120_000);
    await openResearch(page);
    try {
      await cleanUp(page);
      await page.goto("/research");
      await say(page, "Best phone gimbal under budget for vlogging");
      await expect(page.getByRole("status").or(page.getByText(/Live web research isn’t switched on here/)).first()).toBeVisible({ timeout: 90_000 });
      await expect(page.getByText(/Live web research isn’t switched on here/).first()).toBeVisible();
    } finally {
      await cleanUp(page);
    }
  });
});
