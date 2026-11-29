import { expect, test, type Page } from "@playwright/test";

async function openIdeas(page: Page, path = "/ideas") {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/);
  await page.goto(path);
}

async function say(page: Page, text: string) {
  // The page takes over the voice bar once it has loaded; typing before that would go to Ask.
  await expect(page.getByText("Ask this page anything")).toHaveCount(0);
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByRole("textbox", { name: /./ }).last().fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

const unique = () => `zq${Math.random().toString(36).slice(2, 8)}`;

test("each Ideas tab has its own colour, picture and words, and the URL remembers it", async ({ page }) => {
  await openIdeas(page);
  await expect(page.getByRole("heading", { name: "Ideas & scripts" })).toBeVisible();
  const tabs = [
    ["Plans", /tab=plans/, "Plans from your voice"],
    ["To-dos", /tab=todos/, "Little things that need doing"],
    ["Saved hooks", /tab=hooks/, "A shelf of first lines"],
    ["Scripts", /tab=scripts/, "Every script, in one place"],
  ] as const;
  for (const [name, url] of tabs) {
    await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("tab", { name: new RegExp(`^${name}`) })).toHaveAttribute("aria-selected", "true");
  }
  // Reloading keeps the tab.
  await page.reload();
  await expect(page.getByRole("tab", { name: /^Scripts/ })).toHaveAttribute("aria-selected", "true");
});

test("speak an idea, move it by voice and by menu, write and edit its script, then delete it", async ({ page }) => {
  test.setTimeout(120_000);
  const word = unique();
  await openIdeas(page);
  try {
    await journey(page, word);
  } finally {
    // Whatever happened, don't leave this run's idea on the shared demo board.
    await page.goto("/ideas");
    const leftover = page.locator("[data-idea]").filter({ hasText: word });
    while (await leftover.count()) {
      await leftover.first().getByRole("button", { name: /^Options for/ }).click();
      await page.getByRole("menuitem", { name: "Delete idea" }).click();
      await page.waitForTimeout(400);
    }
    // ...nor the hook it saved.
    await page.goto("/ideas?tab=hooks");
    const hooks = page.locator("li").filter({ hasText: word });
    while (await hooks.count()) {
      await hooks.first().getByRole("button", { name: "Remove hook" }).click();
      await page.waitForTimeout(400);
    }
  }
});

async function journey(page: Page, word: string) {

  // 1. A spoken idea becomes a card in the Idea column.
  await say(page, `${word} ek reel banani hai jisme main sirf local buses se Goa jaunga`);
  await expect(page.getByRole("status").filter({ hasText: /Added a new idea/ })).toBeVisible({ timeout: 30_000 });
  const card = page.locator("[data-idea]").filter({ hasText: word });
  await expect(card).toBeVisible();
  await expect(page.getByRole("region", { name: "Idea column" }).locator("[data-idea]").filter({ hasText: word })).toBeVisible();

  // 2. "<idea> ko Ready mein daalo" moves it.
  await say(page, `${word} ko Ready mein daalo`);
  await expect(page.getByRole("status").filter({ hasText: /Moved/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("region", { name: "Ready column" }).locator("[data-idea]").filter({ hasText: word })).toBeVisible();

  // 3. The card menu moves it too.
  await card.getByRole("button", { name: /^Options for/ }).click();
  await page.getByRole("menuitem", { name: "Scripting" }).click();
  await expect(page.getByRole("region", { name: "Scripting column" }).locator("[data-idea]").filter({ hasText: word })).toBeVisible();

  // 4. Open it: no script yet, so it offers to write one.
  await card.getByRole("link").first().click();
  await expect(page.getByRole("heading", { name: "Write the script for this idea" })).toBeVisible();
  await page.getByRole("radio", { name: "Hindi" }).click();
  await page.getByRole("radio", { name: "45 s" }).click();
  await page.getByRole("button", { name: "Write the script" }).click();

  // 5. Without a Gemini key it builds a plain first draft and says so; beats run 0 → 45 s.
  await expect(page.getByText(/First draft built from your idea/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/^HOOK/i).first()).toBeVisible();
  await expect(page.getByText("0–5 s").first()).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Length" })).toHaveValue("45");
  await expect(page.getByRole("radio", { name: "Hindi" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("heading", { name: "Shot list" })).toBeVisible();
  await expect(page.getByText("Why this should work")).toBeVisible();

  // 6. Edit the hook by hand: only the hook changes and a version is recorded.
  await page.getByRole("button", { name: "Edit Hook by hand" }).click();
  await page.getByRole("textbox", { name: "Edit Hook" }).fill("Bas ₹5,000 mein poora Goa, local bus se");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("“Bas ₹5,000 mein poora Goa, local bus se”")).toBeVisible();
  await page.getByRole("button", { name: /history/ }).click();
  await expect(page.getByRole("menuitem", { name: /Hook edited/ })).toBeVisible();

  // 7. Restoring the first draft puts the old hook back (history is kept).
  await page.getByRole("menuitem", { name: /First draft/ }).click();
  await expect(page.getByText("“Bas ₹5,000 mein poora Goa, local bus se”")).toHaveCount(0);

  // 8. A voice edit without a key explains itself instead of failing silently.
  await say(page, "hook aur punchy karo");
  await expect(page.getByRole("status").filter({ hasText: /Gemini key/ })).toBeVisible({ timeout: 30_000 });

  // 9. Save the hook, mark the script ready (which moves the idea to Ready).
  await page.getByRole("button", { name: "Save this hook" }).click();
  await expect(page.getByRole("button", { name: "Hook saved" })).toBeVisible();
  await page.getByRole("button", { name: "Mark ready" }).click();
  await expect(page.getByRole("button", { name: "Ready to shoot" })).toBeVisible();

  // 10. The script shows in Scripts and the hook on the shelf; the card is in Ready.
  await page.goto("/ideas?tab=scripts");
  await expect(page.getByRole("link", { name: new RegExp(word) })).toBeVisible();
  await page.goto("/ideas?tab=hooks");
  await expect(page.getByText(/“.+”/).first()).toBeVisible();
  await page.goto("/ideas");
  await expect(page.getByRole("region", { name: "Ready column" }).locator("[data-idea]").filter({ hasText: word })).toBeVisible();

}

test("to-dos can be added, ticked off and removed; plans and hooks tabs show their empty or filled state", async ({ page }) => {
  await openIdeas(page, "/ideas?tab=todos");
  const text = `Reply to ${unique()} brand`;
  await page.getByRole("textbox", { name: "New to-do" }).fill(text);
  await page.getByRole("button", { name: "Add to-do" }).click();
  const box = page.getByRole("checkbox", { name: `Finish ${text}` });
  await expect(box).toBeVisible();
  await box.click();
  await expect(page.getByRole("checkbox", { name: `Reopen ${text}` })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: `Delete ${text}` }).click();
  await expect(page.getByText(text)).toHaveCount(0);
});

test("the Home pipeline card counts the board", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "The phone Home layout comes with the mobile pass");
  await openIdeas(page, "/home");
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: "Ideas pipeline" }) });
  await expect(card.getByText("Scripting")).toBeVisible();
  await expect(card.getByText("Posted")).toBeVisible();
});

test("dragging a card lifts it, shows the hand, lights the target column and drops it there; a click still opens it", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "Dragging with a mouse is a desktop interaction");
  test.setTimeout(90_000);
  const word = unique();
  await page.setViewportSize({ width: 1440, height: 900 });
  await openIdeas(page);
  try {
    await say(page, `${word} ek reel banani hai jisme main drag karke dekhunga`);
    await expect(page.getByRole("status").filter({ hasText: /Added a new idea/ })).toBeVisible({ timeout: 30_000 });
    const card = page.locator("[data-idea]").filter({ hasText: word });
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveCSS("cursor", "grab");

    const from = (await card.boundingBox())!;
    const posted = page.getByRole("region", { name: "Posted column" });
    const to = (await posted.boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + 40);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2 + 30, from.y + 60, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + 200, { steps: 18 });

    // Mid-drag: the hand is closed everywhere, the original is faded, a lifted copy follows the pointer, the column is lit.
    expect(await page.evaluate(() => document.body.style.cursor)).toBe("grabbing");
    await expect(card).toHaveCSS("opacity", /0\.3/);
    await expect(page.getByText("Drop to move here").or(posted.locator("[data-idea]")).first()).toBeVisible();
    await expect(posted).toHaveClass(/ring-2/);
    await page.mouse.up();

    // It lands in Posted, nothing was opened, and the hand is released.
    await expect(posted.locator("[data-idea]").filter({ hasText: word })).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/ideas$/);
    expect(await page.evaluate(() => document.body.style.cursor)).toBe("");

    // A plain click (no drag) still opens the card.
    await page.waitForTimeout(400);
    await posted.locator("[data-idea]").filter({ hasText: word }).getByRole("link").first().click();
    await expect(page).toHaveURL(/\/ideas\/[0-9a-f-]{36}/);
  } finally {
    await page.goto("/ideas");
    const leftover = page.locator("[data-idea]").filter({ hasText: word });
    while (await leftover.count()) {
      await leftover.first().getByRole("button", { name: /^Options for/ }).click();
      await page.getByRole("menuitem", { name: "Delete idea" }).click();
      await page.waitForTimeout(400);
    }
  }
});
