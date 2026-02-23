import { test as base, Page } from "@playwright/test";

/**
 * Test credentials - must match users in backend.
 * Password logic: username "name" → password "Name123" (capital first letter + 123)
 */
export const TEST_USERS = {
  admin: { username: "admin", password: "Admin123", role: "System Admin" },
  manager: { username: "hamdi", password: "Hamdi123", role: "Manager" },
  cashier: { username: "cashier", password: "Cashier123", role: "Cashier" },
  inventoryStaff: {
    username: "inventory",
    password: "Inventory123",
    role: "Inventory Staff",
  },
  accountant: {
    username: "accountant",
    password: "Accountant123",
    role: "Accountant",
  },
} as const;

type TestUserKey = keyof typeof TEST_USERS;

/**
 * Performs login via UI and waits for redirect to dashboard.
 */
export async function loginAs(
  page: Page,
  userKey: TestUserKey = "admin"
): Promise<void> {
  const user = TEST_USERS[userKey];
  await page.goto("/login");
  await page.getByLabel("Username").fill(user.username);
  await page.getByRole("textbox", { name: "Password" }).fill(user.password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
  await page.waitForURL(/\/(?!login)/, { timeout: 15000 });
}

/**
 * Extended test fixture with authenticated page.
 * Use: test("my test", async ({ authenticatedPage }) => { ... })
 */
export const test = base.extend<{ authenticatedPage: Page }>({
  authenticatedPage: async ({ page }, use, testInfo) => {
    await loginAs(page, "admin");
    await use(page);
  },
});

export { expect } from "@playwright/test";
