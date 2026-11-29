import { expect, test, type Page } from "@playwright/test";

/** Desktop and phone run at the same time on one demo account, so each marks its own events. */
const tag = () => `ZZ${test.info().project.name}`;
const istDay = (offset: number) => {
  const t = new Date(Date.now() + 5.5 * 3600_000 + offset * 86_400_000);
  return t.toISOString().slice(0, 10);
};

async function openCalendar(page: Page, path = "/calendar") {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });
  await page.goto(path);
}

/** Says something on whichever screen this is: the voice bar on a laptop, the full-screen capture on a phone. */
async function say(page: Page, text: string) {
  const phone = (page.viewportSize()?.width ?? 1440) < 1024;
  if (phone) {
    await page.getByRole("button", { name: "Talk to Goonj" }).click();
    const box = page.getByRole("textbox", { name: "What do you want to say?" });
    const typeBtn = page.getByRole("button", { name: "Type instead" });
    await expect(box.or(typeBtn)).toBeVisible();
    if (!(await box.isVisible())) await typeBtn.click();
    await box.fill(text);
    await page.getByRole("button", { name: "Send", exact: true }).click();
  } else {
    await expect(page.getByText("Ask this page anything")).toHaveCount(0);
    await page.getByRole("button", { name: "Type instead" }).click();
    await page.getByRole("textbox", { name: /./ }).last().fill(text);
    await page.getByRole("button", { name: "Send", exact: true }).click();
  }
}

/** Removes every event these tests made, so the shared demo calendar stays as seeded. */
async function cleanUp(page: Page) {
  await page.goto(`/calendar?view=list`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (let i = 0; i < 10; i++) {
    const mine = page.getByRole("button", { name: new RegExp(tag()) }).first();
    if ((await mine.count()) === 0) break;
    await mine.click();
    await page.getByRole("button", { name: "Remove from calendar" }).click();
    await expect(page.getByRole("dialog", { name: "Edit event" })).toHaveCount(0);
  }
}

test.describe("Calendar", () => {
  test.describe.configure({ mode: "serial" });

  test("the screen has the month, the three views, the legend and the day's list", async ({ page }) => {
    await openCalendar(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/January|February|March|April|May|June|July|August|September|October|November|December/);
    for (const v of ["Week", "Month", "List"]) await expect(page.getByRole("tab", { name: v })).toBeVisible();
    for (const k of ["Posts", "Deals", "Shoots"]) await expect(page.getByRole("button", { name: k, exact: true })).toBeVisible();
    await expect(page.getByRole("group", { name: "Week" }).getByRole("button")).toHaveCount(7);

    await page.getByRole("tab", { name: "Month" }).click();
    await expect(page.getByRole("grid")).toBeVisible();
    await page.getByRole("tab", { name: "List" }).click();
    await expect(page.getByRole("region", { name: "Coming up" })).toBeVisible();
    await page.getByRole("tab", { name: "Week" }).click();

    // The legend hides and shows a kind of thing.
    const posts = page.getByRole("button", { name: "Posts", exact: true });
    await posts.click();
    await expect(posts).toHaveAttribute("aria-pressed", "false");
    await posts.click();
    await expect(posts).toHaveAttribute("aria-pressed", "true");
  });

  test("a day with nothing says what to do, and the menu's Calendar is open", async ({ page }) => {
    await openCalendar(page, `/calendar?day=${istDay(300)}`);
    await expect(page.getByText(/^Nothing on /)).toBeVisible();
    await expect(page.getByText(/Thursday 7:30 pm Goa reel shoot/).first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("say it, check it, save it, undo it: a shoot added by voice", async ({ page }) => {
    test.setTimeout(120_000);
    await openCalendar(page, `/calendar?day=${istDay(1)}`);
    try {
      await cleanUp(page);
      await page.goto(`/calendar?day=${istDay(1)}`);
      await say(page, `kal 5 baje ${tag()} shoot`);
      const card = page.getByRole("region", { name: "Goonj understood" });
      await expect(card).toBeVisible({ timeout: 30_000 });
      await expect(card).toContainText("Add shoot");
      await expect(card).toContainText(tag());
      await expect(card).toContainText("17:00");
      // Nothing is on the calendar until it is confirmed.
      await expect(page.getByRole("button", { name: new RegExp(tag()) })).toHaveCount(0);

      await card.getByRole("button", { name: /save it/ }).click();
      await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("button", { name: new RegExp(tag()) })).toBeVisible();
      await expect(page.getByText("17:00", { exact: true })).toBeVisible();

      await page.getByRole("button", { name: "Undo" }).click();
      await expect(page.getByRole("button", { name: new RegExp(tag()) })).toHaveCount(0, { timeout: 30_000 });
    } finally {
      await cleanUp(page);
    }
  });

  test("move it by voice, and add and remove one by hand", async ({ page }) => {
    test.setTimeout(150_000);
    await openCalendar(page, `/calendar?day=${istDay(1)}`);
    try {
      await cleanUp(page);
      await page.goto(`/calendar?day=${istDay(1)}`);
      // By hand.
      await page.getByRole("button", { name: "Add to calendar" }).click();
      const sheet = page.getByRole("dialog", { name: "Add to calendar" });
      await sheet.getByRole("tab", { name: "Post" }).click();
      await sheet.getByRole("textbox", { name: "Name" }).fill(`${tag()} by hand`);
      await sheet.getByRole("button", { name: "Add", exact: true }).click();
      await expect(page.getByRole("button", { name: new RegExp(`${tag()} by hand`) })).toBeVisible({ timeout: 20_000 });

      // By voice: move it to the day after.
      const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" }).format(new Date(`${istDay(1)}T00:00:00Z`));
      const nextWeekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" }).format(new Date(`${istDay(2)}T00:00:00Z`));
      await say(page, `move ${weekday}'s ${tag()} by hand to ${nextWeekday} morning`);
      const card = page.getByRole("region", { name: "Goonj understood" });
      await expect(card).toContainText("Move", { timeout: 30_000 });
      await expect(card).toContainText("10:00");
      await card.getByRole("button", { name: /save it/ }).click();
      await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible({ timeout: 30_000 });

      // The day it left is empty again.
      await page.goto(`/calendar?day=${istDay(1)}`);
      await expect(page.getByRole("button", { name: new RegExp(`${tag()} by hand`) })).toHaveCount(0);
      await page.goto(`/calendar?day=${istDay(2)}`);
      await expect(page.getByRole("button", { name: new RegExp(`${tag()} by hand`) })).toBeVisible();

      // Edit and remove by hand.
      await page.getByRole("button", { name: new RegExp(`${tag()} by hand`) }).click();
      await page.getByRole("button", { name: "Remove from calendar" }).click();
      await expect(page.getByRole("button", { name: new RegExp(`${tag()} by hand`) })).toHaveCount(0, { timeout: 20_000 });
    } finally {
      await cleanUp(page);
    }
  });

  test("an unclear request is asked about, and nothing is invented", async ({ page }) => {
    test.setTimeout(90_000);
    await openCalendar(page);
    await say(page, "add the Goa shoot");
    await expect(page.getByRole("status").filter({ hasText: /Which day/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("region", { name: "Goonj understood" })).toHaveCount(0);
  });
});
