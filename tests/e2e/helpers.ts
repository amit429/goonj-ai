import { expect, type Page } from "@playwright/test";

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 1024;

/**
 * Says something to Goonj by typing it, on whichever screen this is: the black bar on a laptop,
 * the full-screen capture behind the big mic button on a phone.
 */
export async function say(page: Page, text: string) {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Talk to Goonj" }).click();
    const box = page.getByRole("textbox", { name: "What do you want to say?" });
    const typeBtn = page.getByRole("button", { name: "Type instead" });
    // With no microphone in the test browser the capture offers typing by itself; otherwise ask for it.
    await expect(box.or(typeBtn)).toBeVisible();
    if (!(await box.isVisible())) await typeBtn.click();
    await box.fill(text);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    return;
  }
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByRole("textbox", { name: /./ }).last().fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** Laptop: the page takes over the voice bar once it has loaded; typing before that would go to Ask. */
export async function waitForPageVoice(page: Page) {
  if (!isPhone(page)) await expect(page.getByText("Ask this page anything")).toHaveCount(0);
}

export async function signOutAnywhere(page: Page) {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
  } else {
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
  }
}
