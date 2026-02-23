import { test, expect } from "@playwright/test";

test.describe("Transactions (POS) Page", () => {
  test("cashier can access transactions page", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("cashier");
    await page.getByRole("textbox", { name: "Password" }).fill("Cashier123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/(?!login)/, { timeout: 15000 });

    await page.goto("/transactions");
    await expect(page).toHaveURL(/\/transactions/);
    await expect(
      page.getByText(/transactions|checkout|products|point of sale/i)
    ).toBeVisible({ timeout: 10000 });
  });
});
