import { expect, test, type Page } from "@playwright/test";
import { say as sayTo, waitForPageVoice } from "./helpers";

async function openDeals(page: Page, path = "/deals") {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });
  await page.goto(path);
}

async function say(page: Page, text: string) {
  await waitForPageVoice(page);
  await sayTo(page, text);
}

const handled = new WeakSet<Page>();
/** Accepts confirm dialogs, once per page: a second handler would try to accept the same dialog twice. */
function acceptDialogs(page: Page) {
  if (handled.has(page)) return;
  handled.add(page);
  page.on("dialog", (d) => void d.accept());
}

/** Removes every deal whose brand starts with `prefix`, so the shared demo board stays as seeded. */
async function removeDeals(page: Page, prefix: string) {
  acceptDialogs(page);
  await page.goto("/deals?tab=table");
  for (let i = 0; i < 8; i++) {
    await page.getByRole("textbox", { name: "Search deals" }).fill(prefix);
    const rows = page.locator("tbody tr[aria-selected]");
    if ((await rows.count()) === 0) break;
    await rows.first().click();
    await page.getByRole("button", { name: "More for this deal" }).click();
    await page.getByRole("menuitem", { name: "Delete deal" }).click();
    await page.waitForTimeout(700);
    await page.goto("/deals?tab=table");
  }
}

test.describe("Brand deals", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => isMobile, "Built for the web layout; mobile has its own screens");

  test("the page matches the design: tabs, the four numbers, the five columns and the open deal", async ({ page }) => {
    await openDeals(page);
    await expect(page.getByRole("heading", { name: "Brand deals", level: 1 })).toBeVisible();
    await expect(page.getByText("Say what happened with a brand. Goonj files it, dates it and reminds you.")).toBeVisible();
    for (const t of ["Pipeline", "Table", "Payments", "Contacts", "Rate card"]) await expect(page.getByRole("tab", { name: new RegExp(`^${t}`) })).toBeVisible();
    for (const k of ["Open pipeline", "Confirmed this month", "Awaiting payment", "Win rate"]) await expect(page.getByText(k, { exact: true })).toBeVisible();
    for (const c of ["Lead", "Negotiating", "In production", "Live", "Paid"]) await expect(page.getByRole("region", { name: `${c} column` })).toBeVisible();
    await expect(page.getByRole("region", { name: "Negotiating column" }).getByText("Zostel")).toBeVisible();
    await expect(page.getByRole("region", { name: "In production column" }).getByText("boAt")).toBeVisible();
    await expect(page.getByRole("button", { name: /Add deal by voice/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Export/ })).toBeVisible();
  });

  test("a deal opens with its fee, stage, deliverables, payments and activity", async ({ page }) => {
    await openDeals(page);
    await page.getByRole("region", { name: "In production column" }).getByText("boAt").click();
    await expect(page).toHaveURL(/deal=/);
    const panel = page.getByRole("region", { name: "boAt deal" });
    await expect(panel).toContainText("Airdopes travel edit");
    await expect(panel).toContainText("₹60,000");
    await expect(panel).toContainText("50% received");
    await expect(panel.getByRole("button", { name: "Move to Draft" })).toHaveAttribute("aria-current", "step");
    await expect(panel.getByRole("checkbox", { name: "Reopen Script approved by brand" })).toHaveAttribute("aria-checked", "true");
    await expect(panel.getByRole("checkbox", { name: "Finish Reel draft" })).toHaveAttribute("aria-checked", "false");
    await expect(panel.getByRole("region", { name: "Activity" })).toContainText("Added by voice");
    await expect(panel.getByRole("button", { name: "Write script for this" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Invoice" })).toBeVisible();
  });

  test("say it, check it, save it, undo it: a new deal by voice, confirmed by voice", async ({ page }) => {
    test.setTimeout(120_000);
    await openDeals(page);
    try {
      await removeDeals(page, "Testbrand");
      await page.goto("/deals");
      await say(page, "Testbrand ne 50K offer kiya, 1 reel 2 stories");
      const card = page.getByRole("region", { name: "Goonj understood" });
      await expect(card).toBeVisible({ timeout: 30_000 });
      await expect(card).toContainText("New deal · Testbrand");
      await expect(card).toContainText("1 reel + 2 stories");
      await expect(card).toContainText("₹50,000");
      // Nothing is on the board until it is confirmed.
      await expect(page.getByRole("region", { name: "Lead column" }).getByText("Testbrand")).toHaveCount(0);

      await card.getByRole("button", { name: /save it/ }).click();
      await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("region", { name: "Lead column" }).getByText("Testbrand")).toBeVisible();
      // The deal's own log says it was added by voice, with the words.
      await expect(page.getByRole("region", { name: "Testbrand deal" }).getByRole("region", { name: "Activity" })).toContainText("Added by voice: “Testbrand ne 50K offer kiya");

      // Undo puts everything back.
      await page.getByRole("button", { name: "Undo" }).click();
      await expect(page.getByRole("region", { name: "Lead column" }).getByText("Testbrand")).toHaveCount(0, { timeout: 30_000 });

      // Said again, and this time confirmed by saying "haan".
      await say(page, "Testbrand ne 50K offer kiya, 1 reel 2 stories");
      await expect(page.getByRole("region", { name: "Goonj understood" })).toBeVisible({ timeout: 30_000 });
      await say(page, "haan");
      await expect(page.getByRole("region", { name: "Lead column" }).getByText("Testbrand")).toBeVisible({ timeout: 30_000 });

      // A change to an existing deal: stage and next step, with the review first.
      await say(page, "Testbrand ne haan bola, draft 16 Dec");
      const second = page.getByRole("region", { name: "Goonj understood" });
      await expect(second).toContainText("Testbrand: ");
      await expect(second).toContainText("Confirmed");
      await second.getByRole("button", { name: /save it/ }).click();
      await expect(page.getByRole("region", { name: "In production column" }).getByText("Testbrand")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("region", { name: "Testbrand deal" })).toContainText("Moved to Confirmed");
    } finally {
      await removeDeals(page, "Testbrand");
    }
  });

  test("a question is answered from the deals, and an unclear one is asked about", async ({ page }) => {
    test.setTimeout(90_000);
    await openDeals(page);
    await say(page, "Kaunse payments pending hain?");
    const answer = page.getByRole("status").filter({ hasText: "boAt" });
    await expect(answer).toBeVisible({ timeout: 30_000 });
    await expect(answer).toContainText("Mamaearth");
    await expect(answer).toContainText(/Total: ₹/);
    await say(page, "hmm kuch samajh nahi aa raha");
    await expect(page.getByRole("status").filter({ hasText: /couldn't find a deal update/ })).toBeVisible({ timeout: 30_000 });
  });

  test("drag a deal to another column, and edit its details in place", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1600, height: 1000 });
    await openDeals(page);
    try {
      await removeDeals(page, "Testbrand");
      await page.goto("/deals");
      await page.getByRole("button", { name: "Add by hand" }).click();
      await page.getByRole("textbox", { name: "Brand" }).fill("Testbrand Drag");
      await page.getByRole("textbox", { name: "Fee (optional)" }).fill("40-45K");
      await page.getByRole("button", { name: "Add deal", exact: true }).click();
      const card = page.locator("[data-deal]").filter({ hasText: "Testbrand Drag" });
      await expect(card).toBeVisible({ timeout: 30_000 });
      await expect(card).toContainText("₹40–45K");

      const from = (await card.boundingBox())!;
      const to = (await page.getByRole("region", { name: "Negotiating column" }).boundingBox())!;
      await page.mouse.move(from.x + from.width / 2, from.y + 20);
      await page.mouse.down();
      await page.mouse.move(from.x + 40, from.y + 50, { steps: 4 });
      await page.mouse.move(to.x + to.width / 2, to.y + 150, { steps: 16 });
      await expect(page.getByRole("region", { name: "Negotiating column" })).toHaveClass(/ring-2/);
      await page.mouse.up();
      await expect(page.getByRole("region", { name: "Negotiating column" }).locator("[data-deal]").filter({ hasText: "Testbrand Drag" })).toBeVisible({ timeout: 20_000 });

      // Edit in place: fee accepts "60K".
      await card.first().click();
      const panel = page.getByRole("region", { name: "Testbrand Drag deal" });
      await panel.getByRole("button", { name: "Edit Fee" }).click();
      await panel.getByRole("textbox", { name: "Fee" }).fill("60K");
      await panel.getByRole("textbox", { name: "Fee" }).press("Enter");
      await expect(panel).toContainText("₹60,000", { timeout: 20_000 });
      // A deliverable and a payment, by hand.
      await panel.getByRole("textbox", { name: "New deliverable" }).fill("Reel draft");
      await panel.getByRole("textbox", { name: "Due day" }).fill("16 Dec");
      await panel.getByRole("button", { name: "Add deliverable" }).click();
      await expect(panel.getByRole("checkbox", { name: "Finish Reel draft" })).toBeVisible({ timeout: 20_000 });
      await panel.getByRole("checkbox", { name: "Finish Reel draft" }).click();
      await expect(panel.getByRole("checkbox", { name: "Reopen Reel draft" })).toHaveAttribute("aria-checked", "true", { timeout: 20_000 });
    } finally {
      await removeDeals(page, "Testbrand");
    }
  });

  test("Table sorts and filters; Payments lists what is owed; Contacts adds and removes a person", async ({ page }) => {
    test.setTimeout(120_000);
    await openDeals(page, "/deals?tab=table");
    await expect(page.getByRole("region", { name: "All deals" })).toBeVisible();
    await page.getByRole("button", { name: /^Paid \d/ }).click();
    await expect(page.locator("tbody tr").filter({ hasText: "Skybags" })).toBeVisible();
    await expect(page.locator("tbody tr").filter({ hasText: "Zostel" })).toHaveCount(0);
    await page.getByRole("button", { name: /^All \d/ }).click();
    await page.getByRole("textbox", { name: "Search deals" }).fill("zost");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await page.getByRole("textbox", { name: "Search deals" }).fill("");
    await page.getByRole("button", { name: "Fee" }).click();
    await expect(page.getByRole("columnheader", { name: /Fee/ })).toHaveAttribute("aria-sort", /ascending|descending/);

    await page.getByRole("tab", { name: /^Payments/ }).click();
    await expect(page).toHaveURL(/tab=payments/);
    const owed = page.getByRole("region", { name: "Awaiting payment" });
    await expect(owed).toContainText("boAt");
    await expect(owed).toContainText("Mamaearth");
    await expect(owed).toContainText("invoice #016");
    await expect(page.getByRole("region", { name: "Received" })).toContainText("Skybags");

    await page.getByRole("tab", { name: /^Contacts/ }).click();
    await expect(page.getByRole("region", { name: "boAt contacts" })).toContainText("Priya S.");
    acceptDialogs(page);
    await page.getByRole("button", { name: "Add contact" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Testperson X");
    await page.getByRole("textbox", { name: "Brand" }).fill("Testbrand Contacts");
    await page.getByRole("textbox", { name: "Role" }).fill("Marketing");
    await page.getByRole("button", { name: "Save contact" }).click();
    await expect(page.getByRole("region", { name: "Testbrand Contacts contacts" })).toContainText("Testperson X", { timeout: 20_000 });
    await page.getByRole("article").filter({ hasText: "Testperson X" }).hover();
    await page.getByRole("button", { name: "Delete Testperson X" }).click();
    await expect(page.getByText("Testperson X")).toHaveCount(0, { timeout: 20_000 });
  });

  test("the rate card fills from what you say, and keeps it once saved", async ({ page }) => {
    test.setTimeout(120_000);
    await openDeals(page, "/deals?tab=rate");
    try {
      await expect(page.getByRole("region", { name: "Rates", exact: true })).toBeVisible();
      await expect(page.getByText("From your own deals")).toBeVisible();
      await say(page, "1 reel ka 40K, story 8K, usage rights 20% extra");
      await expect(page.getByRole("status").filter({ hasText: /Heard: 1 reel ₹40,000/ })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole("textbox", { name: "Fee for 1 reel", exact: true })).toHaveValue("40,000");
      await expect(page.getByRole("textbox", { name: "Fee for 1 story", exact: true })).toHaveValue("8,000");
      await expect(page.getByRole("textbox", { name: "Usage rights, % extra" })).toHaveValue("20");
      await expect(page.getByText("Unsaved changes")).toBeVisible();
      await page.getByRole("button", { name: "Save rate card" }).click();
      await expect(page.getByRole("button", { name: "Saved" })).toBeVisible({ timeout: 20_000 });
      await page.reload();
      await expect(page.getByRole("textbox", { name: "Fee for 1 reel", exact: true })).toHaveValue("40,000");
      await expect(page.getByRole("link", { name: "Research market rates" })).toHaveAttribute("href", /\/research\?ask=/);
    } finally {
      // Back to an empty card, as it was.
      await page.goto("/deals?tab=rate");
      for (const l of ["1 reel", "1 story"]) await page.getByRole("textbox", { name: `Fee for ${l}`, exact: true }).fill("");
      await page.getByRole("textbox", { name: "Usage rights, % extra" }).fill("");
      const save = page.getByRole("button", { name: "Save rate card" });
      if (await save.isEnabled({ timeout: 2000 }).catch(() => false)) {
        await save.click();
        await expect(page.getByRole("button", { name: "Saved" })).toBeVisible({ timeout: 20_000 });
      }
    }
  });

  test("the spreadsheet export and the printable invoice carry the deal's real numbers", async ({ page }) => {
    await openDeals(page);
    const csv = await page.evaluate(async () => (await fetch("/api/deals/export")).text());
    expect(csv).toContain("Brand,Deal,Stage");
    expect(csv).toContain("boAt");
    expect(csv).toContain("Airdopes travel edit");

    await page.getByRole("region", { name: "In production column" }).getByText("boAt").click();
    await page.getByRole("region", { name: "boAt deal" }).getByRole("button", { name: "Invoice" }).click();
    await expect(page).toHaveURL(/\/deals\/[0-9a-f-]{36}\/invoice/, { timeout: 30_000 });
    const invoice = page.getByRole("article", { name: "Invoice" });
    await expect(invoice).toContainText("#016");
    await expect(invoice).toContainText("boAt");
    await expect(invoice).toContainText("₹30,000");
    await expect(invoice).toContainText("Bank / UPI details");
    await expect(page.getByRole("button", { name: /Print or save as PDF/ })).toBeVisible();
  });

  test("Home shows the deals: the numbers and what is due next", async ({ page }) => {
    await openDeals(page, "/home");
    const card = page.getByRole("link", { name: /Brand deals/ }).filter({ hasText: "Confirmed this month" });
    await expect(card).toContainText(/open deals? worth/);
    await expect(page.getByRole("heading", { name: "Up next" }).locator("..").locator("..")).toContainText(/boAt|Zostel|Uber/);
  });
});

test.describe("Brand deals on a phone", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ isMobile }) => !isMobile, "the phone layout");

  async function removePhoneDeals(page: Page) {
    acceptDialogs(page);
    for (let i = 0; i < 6; i++) {
      await page.goto("/deals");
      await expect(page.getByRole("heading", { name: "Brand deals", level: 1 })).toBeVisible();
      const mine = page.locator("[data-phone-deal]").filter({ hasText: "Phonebrand" }).first();
      if ((await mine.count()) === 0) break;
      await mine.click();
      const sheet = page.getByRole("dialog", { name: "Deal" });
      await sheet.getByRole("button", { name: "More for this deal" }).click();
      await page.getByRole("menuitem", { name: "Delete deal" }).click();
      await expect(sheet).toHaveCount(0, { timeout: 15_000 });
    }
  }

  test("the design's phone screen: three numbers, stage chips, and a card for each deal", async ({ page }) => {
    await openDeals(page);
    await expect(page.getByRole("heading", { name: "Brand deals", level: 1 })).toBeVisible();
    const tiles = page.getByLabel("Summary");
    for (const k of ["Active", "Pipeline", "Unpaid"]) await expect(tiles.getByText(k, { exact: true })).toBeVisible();
    const chips = page.getByRole("group", { name: "Filter by stage" });
    await expect(chips.getByRole("button", { name: /^All \d+/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-phone-deal]").first()).toBeVisible();
    const cards = await page.locator("[data-phone-deal]").count();
    expect(cards).toBeGreaterThan(4);
    await expect(page.getByRole("progressbar").first()).toBeVisible();
    // The desktop board is not on a phone.
    await expect(page.getByRole("region", { name: "Negotiating column" })).toHaveCount(0);

    // Filter by stage, then search.
    await chips.getByRole("button", { name: /^Live \d+/ }).click();
    await expect(page.locator("[data-phone-deal]").filter({ hasText: "Mamaearth" })).toBeVisible();
    await expect(page.locator("[data-phone-deal]").filter({ hasText: "Zostel" })).toHaveCount(0);
    await chips.getByRole("button", { name: /^All \d+/ }).click();
    await page.getByRole("button", { name: "Search deals" }).click();
    await page.getByRole("textbox", { name: "Search deals" }).fill("zost");
    await expect(page.locator("[data-phone-deal]")).toHaveCount(1);
    await page.getByRole("textbox", { name: "Search deals" }).fill("nothing like this");
    await expect(page.getByText("No deal matches that")).toBeVisible();
  });

  test("a deal opens as a sheet with its details", async ({ page }) => {
    await openDeals(page);
    await page.locator("[data-phone-deal]").filter({ hasText: "boAt" }).click();
    const sheet = page.getByRole("dialog", { name: "Deal" });
    const panel = sheet.getByRole("region", { name: "boAt deal" });
    await expect(panel).toContainText("₹60,000");
    await expect(panel.getByRole("checkbox", { name: "Reopen Script approved by brand" })).toBeVisible();
    await expect(sheet).toContainText("Tap the mic");
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  });

  test("add by hand, and by voice through the big mic, then clean up", async ({ page }) => {
    test.setTimeout(150_000);
    await openDeals(page);
    try {
      await removePhoneDeals(page);
      await page.goto("/deals");
      await page.getByRole("button", { name: "Add a deal by hand" }).click();
      const add = page.getByRole("dialog", { name: "Add a deal" });
      await add.getByRole("textbox", { name: "Brand" }).fill("Phonebrand Hand");
      await add.getByRole("textbox", { name: "Fee (optional)" }).fill("40-45K");
      await add.getByRole("button", { name: "Add deal", exact: true }).click();
      // The new deal opens on its own.
      await expect(page.getByRole("dialog", { name: "Deal" }).getByRole("region", { name: "Phonebrand Hand deal" })).toContainText("₹40–45K", { timeout: 20_000 });
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-phone-deal]").filter({ hasText: "Phonebrand Hand" })).toBeVisible();

      // By voice: it is read back first, and only written once confirmed.
      await say(page, "Phonebrand Voice ne 50K offer kiya, 1 reel");
      const card = page.getByRole("region", { name: "Goonj understood" });
      await expect(card).toContainText("New deal · Phonebrand Voice", { timeout: 30_000 });
      await card.getByRole("button", { name: /save it/ }).click();
      await expect(page.getByRole("dialog", { name: "Deal" }).getByRole("region", { name: "Phonebrand Voice deal" })).toBeVisible({ timeout: 30_000 });
    } finally {
      await removePhoneDeals(page);
    }
  });
});
