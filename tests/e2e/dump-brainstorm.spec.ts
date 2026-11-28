import { expect, test, type Page } from "@playwright/test";

async function openAsk(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /Try the demo/ }).click();
  await expect(page).toHaveURL(/\/home/);
  await page.goto("/ask");
}
async function say(page: Page, text: string) {
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByPlaceholder("Type your question…").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

// Web version first: the phone layout for these flows comes later.
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "web layout");
});

const DUMP =
  "Okay random thoughts for December. Agle mahine budget travel pe focus karna hai. Goa under 5K wala idea ek series bana sakte hain. Har Monday Wednesday Friday raat 8:30 pe reel post karunga. Zostel ko reply karna hai is hafte. Mujhe nahi pata ki series ko ek hi naam dena chahiye ya nahi. Aur check karna hai ki travel creators kya rate lete hain.";

test("the tabs are Questions, Brain dumps and Brainstorms (no All, no Research)", async ({ page }) => {
  await openAsk(page);
  for (const name of ["Questions", "Brain dumps", "Brainstorms"]) await expect(page.getByRole("tab", { name })).toBeVisible();
  for (const name of ["All", "Research"]) await expect(page.getByRole("tab", { name, exact: true })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Questions" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Ask your page anything" })).toBeVisible();

  // Each tab is its own mode: its own heading, steps and examples.
  await page.getByRole("tab", { name: "Brain dumps" }).click();
  await expect(page).toHaveURL(/tab=dump/);
  await expect(page.getByRole("tab", { name: "Brain dumps" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Dump it all out loud" })).toBeVisible();
  await expect(page.getByText("Save what you tick, after one yes")).toBeVisible();

  await page.getByRole("tab", { name: "Brainstorms" }).click();
  await expect(page.getByRole("heading", { name: "Think it through with Goonj" })).toBeVisible();
  await expect(page.getByText("Answer one question at a time")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dump it all out loud" })).toHaveCount(0);
});

test("brain dump becomes a review sheet; only ticked items are saved, after one yes", async ({ page }) => {
  test.setTimeout(90_000);
  await openAsk(page);
  await say(page, DUMP);

  await expect(page.getByText("Summary")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /Ideas · 2/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Plans · 1/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /To-dos · 1/ })).toBeVisible();
  await expect(page.getByText("Brainstorm this")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What you said" })).toBeVisible();

  // Untick one idea, then save: nothing is written until the yes.
  await page.getByRole("checkbox", { name: /Select idea/ }).first().click();
  await expect(page.getByText("3 of 4 selected")).toBeVisible();
  await page.getByRole("button", { name: "Save 3 items" }).click();
  await expect(page.getByText("Save 3 items?")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Yes, save" }).click();
  await expect(page.getByText("Saved to your Ideas board").first()).toBeVisible();

  // Saved items are locked (a tick, not a control); the one left out stays selectable.
  await expect(page.getByRole("img", { name: /^Saved:/ })).toHaveCount(3);
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await expect(page.getByText("3 already saved")).toBeVisible();
  await expect(page.getByRole("button", { name: "Select items to save" })).toBeDisabled();

  // Ticking it brings the Save button back for just that item; saving never repeats the others.
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Save 1 item more" }).click();
  await expect(page.getByText("Save 1 item?")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Yes, save" }).last().click();
  await expect(page.getByText("All saved to your Ideas board")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByRole("img", { name: /^Saved:/ })).toHaveCount(4);
});

test("brainstorm asks one question, then offers angles to keep and turn into ideas", async ({ page }) => {
  test.setTimeout(90_000);
  await openAsk(page);
  await say(page, "Soch raha hoon travel ke saath thoda finance content bhi try karun");
  await expect(page.getByText("Is the goal more brand deals, or more saves and followers?")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "What Goonj is using" })).toBeVisible();

  await say(page, "Dono, par brand deals zyada");
  await expect(page.getByText("Angles, from safest to boldest")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Keep" }).first().click();
  await expect(page.getByText("Kept so far").locator("..").getByRole("listitem")).toHaveCount(1);

  // The action is in the fixed header and again at the bottom of the thread.
  await expect(page.getByRole("button", { name: "Turn into ideas (1)" })).toHaveCount(2);
  await page.getByRole("button", { name: "Turn into ideas (1)" }).last().click();
  await expect(page.getByText(/Save 1 idea\?/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Yes, save" }).click();
  await expect(page.getByText("Saved to your Ideas board").first()).toBeVisible();

  // Once turned into ideas, nothing is "kept" any more: the action disables until you keep another.
  const headerButton = page.getByRole("button", { name: "Turn into ideas", exact: true });
  await expect(headerButton).toBeDisabled();
  await expect(page.getByText("angle kept")).toHaveCount(0);
  await expect(page.getByText("Saved to ideas")).toBeVisible();
  await expect(page.getByText("saved", { exact: true })).toBeVisible();
});

test("what you say on the Brain dumps tab is a brain dump, even if the words look like another request", async ({ page }) => {
  test.setTimeout(60_000);
  await openAsk(page);
  await page.getByRole("tab", { name: "Brain dumps" }).click();
  await expect(page.getByRole("heading", { name: "Dump it all out loud" })).toBeVisible();
  // "ideas for …" alone would be answered with "coming soon" on the Questions tab.
  await say(page, "Give me ideas for December. Goa series under 5K. Zostel ko reply karna hai is hafte.");
  await expect(page.getByText("Summary")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/is coming soon/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Brain dumps/ }).or(page.getByText("Brain dumps").first())).toBeVisible();
});

test("'Brainstorm this' on a dump's open question starts a brainstorm, not 'coming soon'", async ({ page }) => {
  test.setTimeout(90_000);
  await openAsk(page);
  await page.getByRole("tab", { name: "Brain dumps" }).click();
  await say(page, DUMP);
  await expect(page.getByText("Brainstorm this")).toBeVisible({ timeout: 30_000 });

  await page.getByText("Brainstorm this").first().click();
  await expect(page.getByRole("heading", { name: "What Goonj is using" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Is the goal more brand deals, or more saves and followers?")).toBeVisible();
  await expect(page.getByText(/is coming soon/)).toHaveCount(0);
});

test("a thread has a Back link to the tab it came from, and the header stays fixed", async ({ page }) => {
  test.setTimeout(90_000);
  await openAsk(page);
  await page.getByRole("tab", { name: "Brain dumps" }).click();
  await say(page, DUMP);
  await expect(page.getByText("Summary")).toBeVisible({ timeout: 30_000 });

  // Fixed header: still on screen after scrolling to the bottom.
  const title = page.getByRole("heading", { level: 1 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(title).toBeInViewport();
  const box = await title.boundingBox();
  expect(box!.y).toBeLessThan(120);

  // Back returns to the Brain dumps tab, not to Questions.
  await page.getByRole("link", { name: /Brain dumps/ }).first().click();
  await expect(page).toHaveURL(/\/ask\?tab=dump/);
  await expect(page.getByRole("heading", { name: "Dump it all out loud" })).toBeVisible();

  await page.getByRole("tab", { name: "Brainstorms" }).click();
  await expect(page.getByRole("heading", { name: "Think it through with Goonj" })).toBeVisible({ timeout: 30_000 });
  await say(page, "Soch raha hoon travel ke saath thoda finance content bhi try karun");
  await expect(page.getByRole("heading", { name: "What Goonj is using" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: /Brainstorms/ }).first().click();
  await expect(page).toHaveURL(/\/ask\?tab=brainstorm/);

  await page.getByRole("tab", { name: "Questions" }).click();
  await expect(page.getByRole("heading", { name: "Ask your page anything" })).toBeVisible({ timeout: 30_000 });
  await say(page, "Meri last reel kyun nahi chali?");
  await expect(page.getByText("Understood as")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: /Questions/ }).first().click();
  await expect(page).toHaveURL(/\/ask$/);
  await expect(page.getByRole("heading", { name: "Ask your page anything" })).toBeVisible();
});
