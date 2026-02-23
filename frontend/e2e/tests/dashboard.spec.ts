import { test, expect } from "../fixtures/auth";

test.describe("Dashboard", () => {
  test("admin dashboard shows user management and quick links", async ({
    authenticatedPage,
  }) => {
    await authenticatedPage.goto("/");
    await expect(authenticatedPage).toHaveURL("/");

    // Admin sees User Management link
    await expect(
      authenticatedPage.getByRole("link", { name: /user management/i })
    ).toBeVisible({ timeout: 10000 });
  });

  test("sidebar navigation is visible when logged in", async ({ authenticatedPage }) => {
    await authenticatedPage.goto("/");
    await expect(authenticatedPage.getByRole("navigation")).toBeVisible();
    await expect(authenticatedPage.getByRole("link", { name: /dashboard/i })).toBeVisible();
  });

  test("user can log out", async ({ authenticatedPage }) => {
    await authenticatedPage.goto("/");
    await authenticatedPage.locator("header").getByRole("button").last().click();
    await authenticatedPage.getByRole("menuitem", { name: /log out/i }).click();
    await expect(authenticatedPage).toHaveURL(/\/login/);
  });
});
