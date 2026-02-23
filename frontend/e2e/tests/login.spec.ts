import { test, expect } from "@playwright/test";

test.describe("Login Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
  });

  test("should display login form with branding", async ({ page }) => {
    await expect(page.getByRole("heading", { name: /sami general trading/i })).toBeVisible();
    await expect(page.getByText(/business management system/i)).toBeVisible();
    await expect(page.getByLabel("Username")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in|log in/i })).toBeVisible();
  });

  test("should show error on invalid credentials", async ({ page }) => {
    await page.getByLabel("Username").fill("invaliduser");
    await page.getByRole("textbox", { name: "Password" }).fill("wrongpassword");
    await page.getByRole("button", { name: /sign in|log in/i }).click();

    // Backend returns "Invalid credentials." or network error message
    await expect(
      page.getByText(/invalid|credentials|failed|error|request/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test("should redirect to dashboard on successful login", async ({ page }) => {
    await page.getByLabel("Username").fill("admin");
    await page.getByRole("textbox", { name: "Password" }).fill("Admin123");
    await page.getByRole("button", { name: /sign in|log in/i }).click();

    await expect(page).toHaveURL(/\/(?!login)/, { timeout: 15000 });
    // Dashboard shows Welcome or heading
    await expect(
      page.getByRole("heading", { name: /welcome|dashboard/i })
    ).toBeVisible({ timeout: 10000 });
  });

  test("should show Signing in... during submission", async ({ page }) => {
    const submitBtn = page.getByRole("button", { name: /sign in/i });
    await page.getByLabel("Username").fill("invalid");
    await page.getByRole("textbox", { name: "Password" }).fill("invalid");
    await submitBtn.click();

    // Brief loading state before error appears
    await expect(page.getByText(/signing in/i)).toBeVisible();
  });
});
