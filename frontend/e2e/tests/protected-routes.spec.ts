import { test, expect } from "../fixtures/auth";

test.describe("Protected Routes", () => {
  test("unauthenticated user should redirect to login when visiting dashboard", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });

  test("unauthenticated user should redirect to login when visiting inventory", async ({
    page,
  }) => {
    await page.goto("/inventory");
    await expect(page).toHaveURL(/\/login/);
  });

  test("authenticated admin should access admin page", async ({ authenticatedPage }) => {
    await authenticatedPage.goto("/admin");
    await expect(authenticatedPage).toHaveURL(/\/admin/);
    await expect(
      authenticatedPage.getByRole("heading", { name: /user management|users/i })
    ).toBeVisible({ timeout: 10000 });
  });

  test("authenticated admin should access logs page", async ({ authenticatedPage }) => {
    await authenticatedPage.goto("/logs");
    await expect(authenticatedPage).toHaveURL(/\/logs/);
  });

  test("authenticated user should access settings", async ({ authenticatedPage }) => {
    await authenticatedPage.goto("/settings");
    await expect(authenticatedPage).toHaveURL(/\/settings/);
  });
});
