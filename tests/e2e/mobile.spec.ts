import { expect, test, type Page } from "@playwright/test";

test.describe("Phone", () => {
  test.skip(({ isMobile }) => !isMobile, "the phone layout");

  async function signIn(page: Page) {
    await page.goto("/login");
    await page.getByRole("button", { name: /Try the demo/ }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });
  }

  test("the bottom bar has the design's four tabs and the big mic, and opens every section from the menu", async ({ page }) => {
    await signIn(page);
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const t of ["Home", "Insights", "Calendar", "Deals"]) await expect(nav.getByText(t, { exact: true })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Talk to Goonj" })).toBeVisible();

    await nav.getByRole("link", { name: "Calendar" }).click();
    await expect(page).toHaveURL(/\/calendar/);
    await expect(nav.getByRole("link", { name: "Calendar" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Deals" }).click();
    await expect(page).toHaveURL(/\/deals/);

    // Insights is not built yet: it says so instead of doing nothing.
    await nav.getByRole("button", { name: "Insights" }).click();
    await expect(page.getByText("Insights is coming soon")).toBeVisible();

    // Sections that are not in the bar are one tap away.
    await page.goto("/home");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    for (const s of ["Home", "Ask", "Ideas & scripts", "Calendar", "Brand deals", "Link Lab", "Web research"]) await expect(menu.getByRole("link", { name: s })).toBeVisible();
    await expect(menu.getByRole("button", { name: "Sign out" })).toBeVisible();
    await menu.getByRole("link", { name: "Link Lab" }).click();
    await expect(page).toHaveURL(/\/link-lab/);
    await expect(menu).toHaveCount(0);
  });

  test("the voice capture: modes, what Goonj is picking up, and typing instead", async ({ page }) => {
    await signIn(page);
    await page.getByRole("button", { name: "Talk to Goonj" }).click();
    const capture = page.getByRole("dialog", { name: "Talk to Goonj" });
    await expect(capture).toBeVisible();
    const modes = capture.getByRole("tablist", { name: "What this is" });
    for (const m of ["Auto", "Ask", "Dump"]) await expect(modes.getByRole("tab", { name: m })).toBeVisible();
    await expect(modes.getByRole("tab", { name: "Auto" })).toHaveAttribute("aria-selected", "true");
    await modes.getByRole("tab", { name: "Dump" }).click();
    await expect(modes.getByRole("tab", { name: "Dump" })).toHaveAttribute("aria-selected", "true");

    // With no microphone in the test browser it offers typing; otherwise ask for it.
    const box = capture.getByRole("textbox", { name: "What do you want to say?" });
    const typeBtn = capture.getByRole("button", { name: "Type instead" });
    await expect(box.or(typeBtn)).toBeVisible();
    if (!(await box.isVisible())) await typeBtn.click();
    await box.fill("Goa series four reels Tuesday and Friday, boAt wala deal fifteenth no eighteenth deadline hai");
    const picking = capture.getByRole("region", { name: "Picking up" });
    await expect(picking).toContainText("4 posts · Tue & Fri");
    await expect(picking).toContainText("boAt · due 18");
    await expect(picking).toContainText("Goa series");

    // Closing it throws nothing away on the page behind.
    await capture.getByRole("button", { name: "Close" }).click();
    await expect(capture).toHaveCount(0);
  });

  test("no page scrolls sideways, and each one has a heading", async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    const paths = ["/home", "/ask", "/ask?tab=dump", "/ideas", "/ideas?tab=plans", "/ideas?tab=hooks", "/link-lab", "/research", "/deals", "/deals?tab=payments", "/deals?tab=contacts", "/deals?tab=rate", "/calendar", "/calendar?view=month", "/calendar?view=list"];
    const wide: string[] = [];
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await page.waitForTimeout(400);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (over > 1) wide.push(`${path} (+${over}px)`);
    }
    expect(wide).toEqual([]);
  });

  test("the Ideas board swipes between columns, and the Link Lab box stacks", async ({ page }) => {
    await signIn(page);
    await page.goto("/ideas");
    await expect(page.getByRole("region", { name: "Idea column" })).toBeVisible();
    const idea = await page.getByRole("region", { name: "Idea column" }).boundingBox();
    const next = await page.getByRole("region", { name: "Scripting column" }).boundingBox();
    expect(idea!.width).toBeGreaterThan(280);
    expect(next!.x).toBeGreaterThan(idea!.x + idea!.width - 5); // side by side, to swipe between

    await page.goto("/link-lab");
    const input = await page.getByRole("textbox", { name: "Instagram link" }).boundingBox();
    const go = await page.getByRole("button", { name: "Analyse", exact: true }).boundingBox();
    expect(go!.y).toBeGreaterThan(input!.y + input!.height - 2); // the button sits under the box
    expect(go!.width).toBeGreaterThan(300);
  });
});
