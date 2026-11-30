import { expect, test } from "@playwright/test";
import { isPhone } from "./helpers";

// Desktop and phone run at once on one demo account: only desktop changes the language, and it leaves the account on Hinglish.
test.describe("Language", () => {
  test.describe.configure({ mode: "serial" });

  test("choose a language from the voice bar and the account menu, and it sticks", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Try the demo/ }).click();
    await expect(page).toHaveURL(/\/home/, { timeout: 30_000 });

    if (isPhone(page)) {
      await page.getByRole("button", { name: "Open menu" }).click();
      const row = page.getByRole("button", { name: /^Language/ });
      // The phone doesn't change the language: desktop does that on the same shared account.
      const current = ((await row.textContent()) ?? "").replace(/^Language/, "").trim();
      await row.click();
      await expect(page.getByRole("button", { name: /^Tamil/ })).toBeVisible();
      await expect(page.getByRole("button", { pressed: true })).toContainText(current);
      await page.getByRole("button", { name: new RegExp(`^${current}`) }).click();
      await expect(row).toContainText(current);
      return;
    }

    const chip = page.getByRole("button", { name: /^Language: / });
    await chip.click();
    await page.getByRole("menuitemradio", { name: /^English/ }).click();
    await expect(chip).toContainText("English");

    // Saved on the account, not just on this page.
    await page.reload();
    await expect(page.getByRole("button", { name: /^Language: English/ })).toBeVisible();

    // The account menu shows it too, and can change it back.
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: /Language/ }).click();
    await expect(page.getByRole("menuitemradio", { name: /^English/ })).toBeChecked();
    await page.getByRole("menuitemradio", { name: /^Hinglish/ }).click();
    await expect(page.getByRole("button", { name: /^Language: Hinglish/ })).toBeVisible();
  });
});
