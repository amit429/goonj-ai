import { expect, test, type Page } from "@playwright/test";

async function openLab(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });
  await page.goto("/link-lab");
}

async function say(page: Page, text: string) {
  // The page takes over the voice bar once it has loaded; typing before that would go to Ask.
  await expect(page.getByText("Ask this page anything")).toHaveCount(0);
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByRole("textbox", { name: /./ }).last().fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** Delete every report and the ideas these tests make, so the shared demo account stays as it was. */
async function cleanUp(page: Page) {
  await page.goto("/link-lab");
  await expect(page.getByRole("heading", { name: "Link Lab", level: 1 })).toBeVisible();
  const del = page.getByRole("button", { name: /^Delete report/ });
  while (await del.count()) {
    await del.first().click({ force: true });
    await page.waitForTimeout(500);
  }
  await page.goto("/ideas");
  await expect(page.getByRole("heading", { name: "Ideas & scripts", level: 1 })).toBeVisible();
  const mine = page.locator("[data-idea]").filter({ hasText: /^(My take on|Answer):/ });
  while (await mine.count()) {
    await mine.first().getByRole("button", { name: /^Options for/ }).click();
    await page.getByRole("menuitem", { name: "Delete idea" }).click();
    await page.waitForTimeout(400);
  }
}

test.describe("Link Lab", () => {
  // These share the demo account's reports and clean up after themselves, so they run one at a time.
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Report screens are built for the web layout; mobile has its own screens");

  test("the landing page explains itself, shows the points as chips, and says what's wrong with a bad link", async ({ page }) => {
    await openLab(page);
    await expect(page.getByRole("heading", { name: "Link Lab" })).toBeVisible();
    await expect(page.getByText("Drop any profile, reel or post.")).toBeVisible();
    for (const p of ["Hook timing", "Comment mood", "Compare with my reels", "Views vs their usual", "Audio & trend", "Caption & hashtags", "Posting time"]) {
      await expect(page.getByRole("button", { name: p, exact: true })).toBeVisible();
    }
    // Points toggle.
    const chip = page.getByRole("button", { name: "Audio & trend", exact: true });
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");

    const box = page.getByRole("textbox", { name: "Instagram link" });
    await box.fill("https://www.youtube.com/watch?v=abc");
    await expect(page.getByText("Check link")).toBeVisible();
    await page.getByRole("button", { name: "Analyse", exact: true }).click();
    await expect(page.locator("p[role=alert]")).toContainText(/Instagram links only/);
    await box.fill("https://www.instagram.com/share/reel/BAbc123/");
    await page.getByRole("button", { name: "Analyse", exact: true }).click();
    await expect(page.locator("p[role=alert]")).toContainText(/share link/);
    // A real-looking link that isn't a bundled sample explains the sample-mode limit.
    await box.fill("https://www.instagram.com/reel/C9xT2kQ_AbC/");
    await expect(page.getByText("Reel", { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "Analyse", exact: true }).click();
    await expect(page.locator("p[role=alert]")).toContainText(/aren’t switched on|sample reels/);
  });

  test("analyse a sample reel: progress, short answer, every tab, actions, back and save", async ({ page }) => {
    test.setTimeout(150_000);
    await openLab(page);
    try {
      await cleanUp(page);
      await page.goto("/link-lab");
      // Pick the first sample reel and the points to ask about.
      await page.getByRole("region", { name: "Try an example" }).getByRole("button").first().click();
      await expect(page.getByRole("textbox", { name: "Instagram link" })).toHaveValue(/instagram\.com\/reel\//);
      await page.getByRole("button", { name: "Analyse", exact: true }).click();

      await expect(page).toHaveURL(/\/link-lab\/[0-9a-f-]{36}/, { timeout: 30_000 });
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });

      // Summary: the cards for the points chosen, and the themes.
      await expect(page.getByRole("heading", { name: "Hook timing" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Comment mood" })).toBeVisible();
      await expect(page.getByRole("heading", { name: /^vs / })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Comment themes" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Posting time" })).toHaveCount(0); // not asked for
      await expect(page.getByText(/^Sample data:/)).toBeVisible();

      // Left card: numbers and actions.
      await expect(page.locator("aside").getByText("vs their usual")).toBeVisible();
      await expect(page.getByRole("button", { name: "Turn into ideas for me" })).toBeEnabled();

      // Each tab is its own URL and shows its own content.
      const tabs: [string, RegExp, string | RegExp][] = [
        ["Metrics", /tab=metrics/, "About the post"],
        ["Comments", /tab=comments/, "What people asked for"],
        ["Hook & script", /tab=hook/, "Transcript"],
        ["Compare with me", /tab=compare/, /This reel against/],
      ];
      for (const [name, url, text] of tabs) {
        await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
        await expect(page).toHaveURL(url);
        await expect(page.getByRole("tab", { name: new RegExp(`^${name}`) })).toHaveAttribute("aria-selected", "true");
        await expect(page.getByText(text).first()).toBeVisible();
      }
      await expect(page.getByText(/Their hook lands|Hook lands at/).first()).toBeVisible();

      // Comments: the sample is 30; more can be read, with the cost shown first (free on sample data).
      await page.getByRole("tab", { name: /^Comments/ }).click();
      await expect(page.getByText(/Read 30 of/)).toBeVisible();
      await page.getByRole("button", { name: "Read more comments" }).click();
      await expect(page.getByText("free · sample data").first()).toBeVisible();
      await page.getByRole("button", { name: /^Read 100/ }).click();
      await expect(page.getByRole("status").filter({ hasText: "Read 100 comments." })).toBeVisible({ timeout: 60_000 });
      await expect(page.getByText(/Read 100 of/)).toBeVisible();

      // Comments filter by mood.
      await page.getByRole("button", { name: /^Doubts\s*\d+ ·/ }).click();
      await expect(page.getByText(/shown/)).toBeVisible();
      await page.getByRole("button", { name: "Clear filters" }).click();

      // Reload keeps the tab; Back goes to the list.
      await page.getByRole("tab", { name: /^Hook/ }).click();
      await expect(page).toHaveURL(/tab=hook/);
      await page.reload();
      await expect(page.getByRole("tab", { name: /^Hook/ })).toHaveAttribute("aria-selected", "true");
      await page.getByRole("link", { name: "All reports" }).click();
      await expect(page).toHaveURL(/\/link-lab$/);
      await expect(page.getByRole("region", { name: "Your reports" })).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(/\/link-lab\/[0-9a-f-]{36}/);

      // Save the report, track the creator, turn it into ideas.
      await page.getByRole("button", { name: "Save report" }).click();
      await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
      await page.getByRole("button", { name: /^Track @/ }).click();
      await expect(page.getByRole("status").filter({ hasText: /tracking|competitors/ })).toBeVisible({ timeout: 30_000 });
      await page.getByRole("button", { name: "Turn into ideas for me" }).click();
      await expect(page.getByRole("status").filter({ hasText: /Saved \d ideas? to your board/ })).toBeVisible({ timeout: 60_000 });

      // The saved report shows under Saved.
      await page.goto("/link-lab");
      await page.getByRole("tab", { name: /^Saved/ }).click();
      await expect(page.getByRole("region", { name: "Your reports" }).getByRole("link").first()).toBeVisible();
    } finally {
      await cleanUp(page);
    }
  });

  test("charts answer a hover: reel bars, hook timeline, mood donut and the paired bars", async ({ page }) => {
    test.setTimeout(150_000);
    await openLab(page);
    try {
      await cleanUp(page);
      await page.goto("/link-lab");
      await page.getByRole("region", { name: "Try an example" }).getByRole("button").first().click();
      await page.getByRole("button", { name: "Analyse", exact: true }).click();
      await expect(page).toHaveURL(/\/link-lab\/[0-9a-f-]{36}/, { timeout: 30_000 });
      const id = page.url().split("/link-lab/")[1].split("?")[0];
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });

      await page.goto(`/link-lab/${id}?tab=metrics`);
      const reels = page.getByRole("group", { name: /Views of their recent reels/ });
      await reels.getByRole("button").nth(3).hover();
      await expect(reels.getByRole("status")).toContainText(/Views[\s\S]*vs their usual/);

      await page.goto(`/link-lab/${id}?tab=hook`);
      await page.getByRole("group", { name: /How the reel is built/ }).getByRole("button", { name: /^Proof/ }).hover();
      await expect(page.getByRole("status").filter({ hasText: /Proof · / })).toBeVisible();

      await page.goto(`/link-lab/${id}?tab=comments`);
      // A ring: its centre is empty, so focus it as a keyboard user would (retried until the page is interactive).
      await expect(async () => {
        await page.getByLabel(/^Positive: \d+ \(\d+%\)/).focus();
        await expect(page.locator("svg text").filter({ hasText: "Positive" })).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 10_000 });

      await page.goto(`/link-lab/${id}?tab=compare`);
      await page.getByRole("button", { name: /^Them: / }).first().hover();
      await expect(page.getByRole("status").filter({ hasText: /^Them / }).first()).toBeVisible();
    } finally {
      await cleanUp(page);
    }
  });

  test("talk to a report: switch tabs, add a point, and ask a question", async ({ page }) => {
    test.setTimeout(150_000);
    await openLab(page);
    try {
      await cleanUp(page);
      await page.goto("/link-lab");
      await page.getByRole("region", { name: "Try an example" }).getByRole("button").nth(1).click();
      await page.getByRole("button", { name: "Analyse", exact: true }).click();
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });

      await say(page, "comments dikhao");
      await expect(page).toHaveURL(/tab=comments/, { timeout: 30_000 });
      await say(page, "compare tab kholo");
      await expect(page).toHaveURL(/tab=compare/, { timeout: 30_000 });

      // "audio bhi dikhao" adds the Audio point and shows its card on Summary.
      await say(page, "audio bhi dikhao");
      await expect(page.getByRole("status").filter({ hasText: /Added to the report/ })).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveURL(/tab=summary/);
      await expect(page.getByRole("heading", { name: "Audio" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Audio & trend", exact: true })).toHaveAttribute("aria-pressed", "true");

      // A question with no Gemini key says so instead of guessing.
      await say(page, "ye reel itni kyun chali?");
      await expect(page.getByRole("status").filter({ hasText: /isn’t switched on here/ })).toBeVisible({ timeout: 30_000 });
    } finally {
      await cleanUp(page);
    }
  });

  test("a profile report reads the creator's recent reels", async ({ page }) => {
    test.setTimeout(120_000);
    await openLab(page);
    try {
      await cleanUp(page);
      await page.goto("/link-lab");
      await page.getByRole("textbox", { name: "Instagram link" }).fill("@tripwithriya");
      await expect(page.getByText("Profile", { exact: true }).first()).toBeVisible();
      await page.getByRole("button", { name: "Analyse", exact: true }).click();
      await expect(page.getByRole("region", { name: "Short answer" })).toBeVisible({ timeout: 90_000 });
      await expect(page.getByRole("heading", { name: "Their last reels" })).toBeVisible();
      await page.getByRole("tab", { name: /^Metrics/ }).click();
      await expect(page.getByRole("heading", { name: "Recent reels" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Report" }).first()).toBeVisible();
      await page.getByRole("tab", { name: /^Compare/ }).click();
      await expect(page.getByText("Hook types side by side")).toBeVisible();
    } finally {
      await cleanUp(page);
    }
  });
});

test.describe("Diagnostics", () => {
  test.skip(({ isMobile }) => isMobile, "Built for the web layout");

  test("shows the call log with its filters, and explains an empty one", async ({ page }) => {
    await openLab(page);
    await page.getByRole("link", { name: "Diagnostics" }).click();
    await expect(page).toHaveURL(/\/diagnostics/);
    await expect(page.getByRole("heading", { name: "Diagnostics" })).toBeVisible();
    await expect(page.getByText("Every call Goonj makes to HikerAPI and Gemini")).toBeVisible();
    for (const t of ["Calls", "Failures", "HikerAPI requests used", "Gemini calls", "HikerAPI requests left"]) await expect(page.getByText(t, { exact: true }).first()).toBeVisible();
    // Filters are links that keep each other.
    await page.getByRole("link", { name: "Failures" }).click();
    await expect(page).toHaveURL(/outcome=error/);
    await page.getByRole("link", { name: "HikerAPI", exact: true }).click();
    await expect(page).toHaveURL(/outcome=error/);
    await expect(page).toHaveURL(/provider=hikerapi/);
    await page.getByRole("link", { name: "Last 7d" }).click();
    await expect(page).toHaveURL(/range=7d/);
    await expect(page.getByRole("link", { name: "Last 7d" })).toHaveAttribute("aria-pressed", "true");
    // With sample data no calls are made, so it says what to expect.
    await expect(page.getByText(/No calls match|Failed|OK/).first()).toBeVisible();
    // The balance check reports when no key is set instead of failing silently.
    await page.getByRole("button", { name: "Check now (free)" }).click();
    await expect(page.getByText(/HIKERAPI_KEY is not set|requests|Couldn't reach|HikerAPI answered/).first()).toBeVisible({ timeout: 15_000 });
  });
});
