# End-to-End Testing with Playwright

This document covers the Playwright e2e testing setup for Sami General Trading, including installation, configuration, running tests, and best practices for maintaining and scaling tests.

---

## Prerequisites

- **Backend** must be running on `http://localhost:3001` (or set `VITE_API_URL` in frontend `.env.local`)
- **Database** must have test users (create via Admin UI or seed scripts).
  - Password logic: username `name` → password `Name123` (capital first letter + 123)
  - Admin: `admin` / `Admin123`
  - Manager: `hamdi` / `Hamdi123`
  - Accountant: `accountant` / `Accountant123`
  - Cashier: `cashier` / `Cashier123`
  - Inventory Staff: `inventory` / `Inventory123`

---

## Installation

Playwright is already installed in the frontend project. If setting up from scratch:

```bash
cd frontend
npm install -D @playwright/test
npx playwright install
```

This installs the test runner and browser binaries (Chromium, Firefox, WebKit).

---

## Configuration

- **Config file:** `frontend/playwright.config.ts`
- **Test directory:** `frontend/e2e/tests/`
- **Fixtures:** `frontend/e2e/fixtures/auth.ts`

### Key Settings

| Setting | Value | Description |
|---------|-------|-------------|
| `baseURL` | `http://localhost:8080` | Frontend dev server URL |
| `webServer` | `npm run dev` | Auto-starts frontend if not running |
| `timeout` | 30s per test | Global test timeout |
| `retries` | 2 (CI only) | Retry failed tests on CI |
| `projects` | chromium, firefox, webkit | Cross-browser testing |

### Environment Variables

- `PLAYWRIGHT_BASE_URL` – Override base URL (e.g. for staging)
- `CI` – Enables retries and single-worker mode

---

## Running Tests

### Basic Commands

```bash
cd frontend

# Run all e2e tests (headless)
npm run test:e2e

# Run with UI mode (interactive)
npm run test:e2e:ui

# Run in headed mode (see browser)
npm run test:e2e:headed

# View last HTML report
npm run test:e2e:report
```

### Filtering Tests

```bash
# Run a specific file
npx playwright test login.spec.ts

# Run tests matching a name
npx playwright test -g "login"

# Run only Chromium
npx playwright test --project=chromium

# Run in debug mode
npx playwright test --debug
```

### CI Usage

```bash
CI=true npm run test:e2e
```

---

## Test Structure

```
frontend/
├── e2e/
│   ├── fixtures/
│   │   └── auth.ts          # loginAs(), authenticatedPage fixture
│   └── tests/
│       ├── login.spec.ts       # Login flow
│       ├── dashboard.spec.ts   # Dashboard, logout
│       ├── protected-routes.spec.ts
│       ├── inventory.spec.ts   # Manager/Inventory Staff flows
│       └── transactions.spec.ts # Cashier POS
├── playwright.config.ts
└── playwright-report/        # Generated HTML report
```

---

## Test Credentials

| User | Username | Password | Role |
|------|----------|----------|------|
| Admin | `admin` | `Admin123` | System Admin |
| Manager | `hamdi` | `Hamdi123` | Manager |
| Accountant | `accountant` | `Accountant123` | Accountant |
| Cashier | `cashier` | `Cashier123` | Cashier |
| Inventory Staff | `inventory` | `Inventory123` | Inventory Staff |

*Password pattern: `Name123` (capital first letter of username + 123)*

---

## Analyzing Results

### HTML Report

After a run, open the report:

```bash
npm run test:e2e:report
```

The report includes:
- Pass/fail summary
- Screenshots on failure
- Traces (with `trace: "on-first-retry"`)
- Video on first retry

### Trace Viewer

For failed tests, use the trace:

```bash
npx playwright show-trace trace.zip
```

### Screenshots and Videos

- **Screenshots:** `frontend/test-results/` (on failure)
- **Videos:** `frontend/test-results/` (on first retry)

---

## Best Practices for Maintaining and Scaling E2E Tests

### 1. Use Fixtures for Authentication

Avoid repeating login in every test. Use the `authenticatedPage` fixture:

```ts
import { test, expect } from "../fixtures/auth";

test("admin can access logs", async ({ authenticatedPage }) => {
  await authenticatedPage.goto("/logs");
  // ...
});
```

### 2. Prefer Role-Based Selectors

Use `getByRole`, `getByLabel`, `getByText` instead of CSS selectors:

```ts
// Good
page.getByRole("button", { name: /sign in/i });
page.getByLabel("Username");

// Avoid
page.locator(".btn-submit");
```

### 3. Use Data Attributes for Unstable UI

When roles/labels are unclear, add `data-testid`:

```tsx
<Button data-testid="submit-login">Sign In</Button>
```

```ts
page.getByTestId("submit-login");
```

### 4. Isolate Test Data

- Use dedicated test users (seeded once)
- Avoid tests that depend on each other
- Consider API mocking for flaky external services

### 5. Keep Tests Independent

Each test should:
- Set up its own state (login if needed)
- Not rely on order of execution
- Clean up if it creates data (e.g. delete created records)

### 6. Use `page.waitForURL` for Navigation

After actions that trigger navigation:

```ts
await page.getByRole("button", { name: /sign in/i }).click();
await page.waitForURL(/\/(?!login)/, { timeout: 15000 });
```

### 7. Handle Async Content

Use `expect().toBeVisible({ timeout })` for dynamic content:

```ts
await expect(page.getByText(/dashboard/i)).toBeVisible({ timeout: 10000 });
```

### 8. Organize by Feature

Group tests by feature or user flow:

```
e2e/tests/
├── auth/
│   ├── login.spec.ts
│   └── logout.spec.ts
├── inventory/
│   ├── products.spec.ts
│   └── stock-alerts.spec.ts
└── sales/
    ├── transactions.spec.ts
    └── returns.spec.ts
```

### 9. Run Critical Path First

Use `test.describe.configure` to prioritize:

```ts
test.describe("Critical path", () => {
  test.describe.configure({ mode: "serial" });
  // ...
});
```

### 10. Document Test Dependencies

In spec files, document which seed data or backend state is required:

```ts
/**
 * Requires: backend seed:admin + seed:data
 * Users: admin, manager, cashier_konel
 */
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Tests time out | Increase `timeout` in config or `expect`; ensure backend is running |
| Login fails | Verify backend is up; run `seed:admin` and `seed:data` |
| Flaky tests | Add explicit waits; use `waitForLoadState`; avoid `waitForTimeout` |
| Base URL wrong | Set `PLAYWRIGHT_BASE_URL` or check `webServer` in config |
| Browsers not found | Run `npx playwright install` |

---

## Changelog Entry

When adding or changing e2e tests, log in `CHANGELOG.md`:

```markdown
## [YYYY-MM-DD] [Agent: Cursor] - Playwright E2E Setup
- Added Playwright config, auth fixture, login/dashboard/protected-routes/inventory/transactions tests
- Scripts: test:e2e, test:e2e:ui, test:e2e:headed, test:e2e:report
- Documentation: E2E_TESTING.md
```
