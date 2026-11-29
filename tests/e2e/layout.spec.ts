import { expect, test, type Page } from "@playwright/test";

async function demo(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });
}

test.describe("Laptop layout", () => {
  // They share the demo account (and one makes a report), so they run one at a time.
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Built for the web layout; mobile has its own screens");
  test.use({ viewport: { width: 1280, height: 800 } });

  test("no floating suggestion chips on any page", async ({ page }) => {
    await demo(page);
    for (const path of ["/home", "/ask", "/ideas", "/link-lab", "/research", "/deals"]) {
      await page.goto(path);
      await expect(page.getByRole("button", { name: /Kaunse payments pending hain\?|Why did my last reel flop\?|Zostel ne 45K pe haan bola, draft 16 Dec/ })).toHaveCount(0);
    }
  });

  test("the 90-day chart stays readable on a 13-inch screen and every bar has numbers on hover", async ({ page }) => {
    await demo(page);
    await page.goto("/home");
    await page.getByRole("tab", { name: "90D" }).click();
    const chart = page.getByRole("group", { name: "Reel views chart" });
    const bars = chart.getByRole("button");
    expect(await bars.count()).toBeGreaterThan(8);
    const box = await chart.boundingBox();
    expect(box!.width).toBeGreaterThan(500); // a full-width chart, not a squeezed column
    await bars.nth(4).hover();
    const tip = chart.getByRole("status");
    await expect(tip).toContainText("Week of");
    await expect(tip).toContainText("Views");
    await expect(tip).toContainText("Reels");
    // Four stats sit above the chart.
    await expect(page.getByText("Avg per week")).toBeVisible();
    await expect(page.getByText("Best week")).toBeVisible();
  });

  test("the sparklines and the best-time grid answer a hover", async ({ page }) => {
    await demo(page);
    await page.goto("/home?range=30");
    const spark = page.getByLabel(/Last \d+ days?: /).first();
    await spark.hover();
    await expect(page.getByRole("status").filter({ hasText: /Last \d+ days?/ }).first()).toBeVisible();
    await page.getByRole("button", { name: /^Thu 6p: / }).hover();
    await expect(page.getByRole("status").filter({ hasText: /Thu, 6–9 pm/ })).toContainText(/your usual views|no reels/);
  });

  test("Ask keeps its tabs on the right on every tab", async ({ page }) => {
    await demo(page);
    for (const tab of ["", "?tab=dump", "?tab=brainstorm"]) {
      await page.goto(`/ask${tab}`);
      const tabs = page.getByRole("tablist", { name: "Thread type" });
      const title = page.getByRole("heading", { name: "Ask", level: 1 });
      const t = (await tabs.boundingBox())!;
      const h = (await title.boundingBox())!;
      expect(t.x).toBeGreaterThan(h.x + 300); // to the right of the title, not below it
      expect(Math.abs(t.y + t.height / 2 - (h.y + 30))).toBeLessThan(40); // on the same row
    }
  });


  test("in each sidebar category the open pages come first and the Soon ones follow", async ({ page }) => {
    await demo(page);
    const groups = await page.getByRole("navigation", { name: "Workspace" }).locator("ul").evaluateAll((uls) =>
      uls.map((ul) => [...ul.querySelectorAll("li")].map((li) => ({ text: li.textContent ?? "", soon: /Soon/.test(li.textContent ?? "") }))),
    );
    expect(groups).toHaveLength(3);
    for (const g of groups) {
      const firstSoon = g.findIndex((i) => i.soon);
      if (firstSoon >= 0) expect(g.slice(firstSoon).every((i) => i.soon)).toBe(true);
    }
    expect(groups[0].map((i) => i.text.replace("Soon", ""))).toEqual(["Home", "Ask", "Ideas & scripts", "Calendar", "Brand deals"]);
  });

  test("navigating answers at once: the sidebar highlights the click and a progress bar runs while the server is slow", async ({ page }) => {
    await demo(page);
    // Make every page request slow, like a busy server.
    await page.route(/_rsc=/, async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    });
    await page.getByRole("link", { name: "Ideas & scripts" }).click();
    await expect(page.getByRole("link", { name: "Ideas & scripts" })).toHaveAttribute("aria-current", "page", { timeout: 800 });
    await expect(page.getByTestId("nav-progress")).toBeVisible({ timeout: 800 });
    await expect(page).toHaveURL(/\/ideas/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Ideas & scripts", level: 1 })).toBeVisible();
    await expect(page.getByTestId("nav-progress")).toHaveCount(0, { timeout: 5000 });
  });

  test("every route has a loading skeleton", async () => {
    const { readdirSync, statSync, existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    const root = join(process.cwd(), "src/app/(app)");
    const missing: string[] = [];
    const walk = (dir: string) => {
      if (existsSync(join(dir, "page.tsx")) && !existsSync(join(dir, "loading.tsx"))) missing.push(dir.replace(root, "") || "/");
      for (const name of readdirSync(dir)) if (statSync(join(dir, name)).isDirectory()) walk(join(dir, name));
    };
    walk(root);
    expect(missing).toEqual([]);
  });
});
