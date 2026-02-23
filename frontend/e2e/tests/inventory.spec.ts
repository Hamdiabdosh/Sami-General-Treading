import { test, expect } from "@playwright/test";

test.describe("Inventory Page", () => {
  test("manager can access inventory and stock alerts", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("hamdi");
    await page.getByRole("textbox", { name: "Password" }).fill("Hamdi123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/(?!login)/, { timeout: 15000 });

    await page.goto("/inventory");
    await expect(page).toHaveURL(/\/inventory/);
    await expect(page.getByText(/inventory|products|stock|add product/i)).toBeVisible({
      timeout: 10000,
    });
  });

  test("manager can navigate to stock alerts via sidebar", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill("hamdi");
    await page.getByRole("textbox", { name: "Password" }).fill("Hamdi123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/(?!login)/, { timeout: 15000 });

    await page.getByRole("link", { name: /stock alerts/i }).click();
    await expect(page).toHaveURL(/\/inventory\/alerts/);
  });
});
