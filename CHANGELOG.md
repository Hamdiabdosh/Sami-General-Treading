# Changelog

## [2025-02-23] [Agent: Cursor] - Schema Fix and Basic Tax & Discount

### Database

- **products.image_url:** Migration `alter_product_image_url_to_text.sql` – changed from `VARCHAR(500)` to `TEXT` to support base64 data URLs from camera/file uploads.
- **sales:** Migration `add_sale_tax_and_discount.sql` – added `subtotal_amount`, `discount_amount`, `tax_amount` columns for tax and order-level discount.

### Backend

- **Product model:** `imageUrl` field type changed to `DataTypes.TEXT`.
- **Sale model:** Added `subtotalAmount`, `discountAmount`, `taxAmount` fields.
- **POST /api/sales:** Accepts optional `discountAmount`; computes tax as `(subtotal - discountAmount) * TAX_RATE_PERCENT/100`; stores subtotal, discount, tax, total. Env `TAX_RATE_PERCENT` (default 15).
- **Receipt data:** Response includes `subtotalAmount`, `discountAmount`, `taxAmount` for display.

### Frontend

- **Transactions (POS):** Discount input (Br amount); checkout panel shows Subtotal, Discount, Tax (%), Total; tax rate from `VITE_TAX_RATE_PERCENT` (default 15).
- **Receipt:** Displays Subtotal, Discount (if any), Tax, Total; Share (WhatsApp) includes tax/discount lines.
- **Hold Order:** Persists `discountAmount`; Restore restores it.

### Docs

- **API_DOCS.md:** Documented `discountAmount`, tax calculation, new sale response fields, `TAX_RATE_PERCENT`.
- **UI_FLOW.md:** Updated Transactions section with tax/discount flow.

---

## [2025-02-21] [Agent: Cursor] - Clear Seed Data Script

- Added backend/scripts/clearSeedData.js to remove demo data (users, products, sales, etc.)
- Preserves roles and admin user. Run: npm run seed:clear
- Use --no-keep-admin to also remove the admin user.

---

## [2025-02-20] [Agent: Cursor] - Examiner Weakness 7 Remediation

### Backend

- **W7 – quantityBefore stored:** Added `quantity_before` column to `stock_adjustments` table. Migration backfills existing rows and new adjustments (receive, adjust, PO receive) now store the actual pre-adjustment value. Audit trail uses stored value instead of deriving it, making the trail tamper-evident and recoverable if `quantity_after` is corrupted.

---

## [2025-02-20] [Agent: Cursor] - Examiner Weaknesses 4, 5 & 6 Remediation

### Backend

- **W4 – Override token replay protection:** Override tokens now include a unique `jti` (JWT ID). Each token can be used only once. Used JTIs are stored in `override_token_used` table. Replay attempts return 403. Migration: `database/migrations/add_override_token_used.sql`.
- **W5 – Reason field sanitization:** `reason` fields in stock adjustments (receive, adjust) are sanitized to prevent stored XSS. New utility `backend/src/utils/sanitize.js` escapes HTML entities and limits length to 500 chars.
- **W6 – verify-manager audit:** Failed verify-manager attempts (user not found, invalid password, not Manager role) are now logged to `audit_logs` with action `verify_manager_failed` and reason in details.

### Docs

- **API_DOCS.md:** Documented override token one-time use, verify-manager failure audit.

---

## [2025-02-20] [Agent: Cursor] - Examiner Weaknesses 1, 2 & 3 Remediation

### Backend

- **W1 – Sale status:** Added `partially_returned` to sales.status ENUM. Migration: `database/migrations/add_partially_returned_status.sql`. Partial returns now set status to `partially_returned` (or `returned` when all items returned). Sales summary and reports include `partially_returned` in revenue.
- **W2 – Manager override audit:** When Cashier applies discount with Manager override token, creates `AuthorizationLog` entry with action `price_override_authorized`, userId = Manager who authorized. Closes audit trail gap for discounted sales.
- **W3 – Profit-loss refunds:** `GET /api/reports/profit-loss` now subtracts approved `SaleReturnItem.subtotalRefunded` from revenue. Same logic applied to reconciliation and branch-comparison endpoints.

### Frontend

- **RecentSales, SalesReports:** Status display shows "Partially returned" (amber) for `partially_returned`. Return button visible for both `completed` and `partially_returned` sales.

### Docs

- **API_DOCS.md:** Documented `price_override_authorized` action, `partially_returned` status, profit-loss refund logic.

---

## [2025-02-20] [Agent: Cursor] - Playwright E2E Testing Setup

### Frontend

- **Playwright:** Added `@playwright/test` for end-to-end testing
- **Config:** `playwright.config.ts` with Chromium, Firefox, WebKit; webServer auto-starts frontend
- **Fixtures:** `e2e/fixtures/auth.ts` with `loginAs()`, `authenticatedPage` fixture, `TEST_USERS`
- **Tests:** `e2e/tests/login.spec.ts`, `dashboard.spec.ts`, `protected-routes.spec.ts`, `inventory.spec.ts`, `transactions.spec.ts`
- **Scripts:** `test:e2e`, `test:e2e:ui`, `test:e2e:headed`, `test:e2e:report`

### Docs

- **E2E_TESTING.md:** Installation, configuration, running tests, best practices, troubleshooting

---

## [2025-02-19] [Agent: Cursor] - BikeRiderSpinner Loading Component

### Frontend

- **BikeRiderSpinner:** New loading component with bike rider animation (rotating wheels, minimalist rider silhouette)
- **Location:** `frontend/src/components/loading/BikeRiderSpinner.tsx`
- **Features:** Configurable size (small/medium/large), speed, color scheme; theme-aware (uses `--accent`); accessibility (role, aria-label, prefers-reduced-motion)
- **Integration:** Replaced generic loading text in App (LoginOrRedirect), ProtectedRoute, Inventory, Suppliers

### Docs

- **UI_FLOW.md:** Added BikeRiderSpinner section with usage and integration points

---

## [2025-02-19] [Agent: Cursor] - Manager Module UX Improvements

### Frontend

- **Manager Dashboard:** Loading skeletons and error states with Retry buttons for Today's Sales, Inventory Valuation, Low-Stock Alerts; expanded quick links (Stock Alerts, Purchase Orders, Recent Sales, Sales Reports, Suppliers)
- **Stock Alerts (InventoryHeatMap):** Branch filter via BranchContext; data refetches when branch changes
- **Recent Sales:** Date range presets and custom date inputs; improved empty state with icon, explanation, links to Transactions and Sales Reports
- **Suppliers:** Save & Add Another in Add Supplier dialog; client-side search (name, phone, email); improved empty state with icon and description

### Docs

- **UI_FLOW.md:** Updated Manager Dashboard, Stock Alerts, Recent Sales, Suppliers sections with new flows

---

## [2025-02-19] [Agent: Cursor] - Accountant Module UX Improvements

### Frontend

- **Expenses:** Fixed currency label ($ → Br); added date range presets (This Month, Last Month, This Quarter, Last 12 Months); added "Save & Add Another" in Add Expense dialog; expense table: sortable columns (date, amount, category), description tooltip, pagination (20 per page), category filter
- **Accountant Dashboard:** Loading skeletons and error states with Retry buttons for inventory valuation, expense summary, and profit/loss
- **Reports:** Date range presets; Print Report button with `@media print` styles (hides sidebar, header, buttons when printing)
- **Sales Reports:** Date range presets; improved empty state with icon, explanation, and links to Transactions/Recent Sales; help text for Initiate return (Managers and Accountants)
- **New components:** `DateRangePresets` (reusable preset buttons); extended `dateUtils` with preset helpers (getLastDayOfMonth, getFirstDayOfLastMonth, getLastDayOfLastMonth, getFirstDayOfQuarter, getLastDayOfQuarter, getFirstDayOfLast12Months, getDateRangeForPreset)

### Docs

- **UI_FLOW.md:** Updated Expenses, Reports, Sales Reports sections with new UX flows

---

## [2025-02-19] [Agent: Cursor] - Accountant Capabilities Plan (Implementation Verified)

### Implementation Summary

All four plan items verified/executed:

1. **Margin % in P&L** – Gross Margin % and Net Margin % displayed on Gross Profit and Net Profit cards (Reports.tsx)
2. **Supplies category** – Migration `add_supplies_expense_category.sql` run successfully; Supplies now available in expense dropdown
3. **Financial reconciliation report** – Reconciliation tab in Reports with sales total, COGS, expenses, inventory value, gross/net profit
4. **Recent Sales for Accountant** – Accountant in allowedRoles (App.tsx, AppSidebar); can access `/recent-sales` and process returns

### Frontend

- **Reports P&L tab:** Added Gross Margin % and Net Margin % under Gross Profit and Net Profit cards
- **Reports Reconciliation tab:** New tab showing sales total, COGS, expenses, inventory value (current and by branch), gross/net profit, transaction count. Fetches GET `/api/reports/reconciliation`
- **Recent Sales:** Accountant added to allowed roles (route and sidebar). Accountant can process partial returns from Recent Sales for faster access
- **Sidebar:** Sales group now visible to Accountant; Accountant sees Recent Sales (not Transactions)

### Backend

- **GET /api/reports/reconciliation:** New endpoint (Manager, Accountant). Query: `?from=&to=&branch=`. Returns period, salesTotal, cogs, expenses, inventoryValue, inventoryByBranch, grossProfit, netProfit, transactionCount

### Database

- **Migration:** `add_supplies_expense_category.sql` – Adds Supplies as default expense category (sort_order 5)
- **setupTestDb.js:** Added Supplies migration to schema order

### Docs

- **API_DOCS.md:** Documented reconciliation endpoint
- **UI_FLOW.md:** Updated Recent Sales roles, Reports tabs, Expenses categories

---

## [2025-02-17] [Agent: Cursor] - Role-Based Dashboard Customization

### Frontend

- **Dashboard components:** `frontend/src/components/dashboard/` – WelcomeCard, QuickLinksGrid, dateUtils
- **Role-specific dashboards:** ManagerDashboard, CashierDashboard, AccountantDashboard, InventoryStaffDashboard, AdminDashboard, DefaultDashboard
- **Index.tsx:** Refactored to switch on `user.role` and render the appropriate dashboard
- **Manager:** Today's Sales, Inventory Valuation, Low-Stock Alerts, quick links (Transactions, Inventory, Expenses, Reports)
- **Cashier:** Today's Sales (from sales.list), quick links (Point of Sale, Recent Sales)
- **Accountant:** Inventory Valuation, This Month (Expenses, Net Profit), quick links (Expenses, Reports, Sales Reports)
- **Inventory Staff:** Low-Stock Alerts (branch), quick links (Inventory, Stock Alerts, Purchase Orders)
- **System Admin:** User count, Recent audit activity (last 5), quick links (User Management, Logs, Database Settings)

### Docs

- **UI_FLOW.md:** Added Dashboard section documenting role-specific content and APIs

---

## [2025-02-17] [Agent: Cursor] - Settings: Phone & Profile Picture

### Backend

- **Migration:** `add_user_profile_fields.sql` – Added `phone`, `profile_image_url` to users table
- **Migration:** `alter_profile_image_url_to_text.sql` – profile_image_url as TEXT (supports data URLs)
- **User model:** Added phone, profileImageUrl
- **PATCH /api/auth/profile** – Update phone and profileImageUrl for current user
- **GET /api/auth/me:** Now returns phone, profileImageUrl

### Frontend

- **Settings page:** Profile section with ProfileImageInput (upload file or paste URL), editable phone, Save Changes
- **ProfileImageInput:** Upload from device or paste URL; preview; Remove
- **AppHeader:** Avatar shows profile image when profileImageUrl is set

---

## [2025-02-17] [Agent: Cursor] - POS Final Polish & Return UI

### 1. Loading States (Transactions.tsx)

- **Confirm button:** Shows Loader2 icon (animate-spin) next to "Processing..." when `isSubmitting`

### 2. Return Items UI (Manager/Accountant/System Admin)

- **ReturnDialog:** New component for partial returns. Lists sale items with quantity inputs; user selects items and quantities to return.
- **Initiate Return button:** Added to Recent Sales and Sales Reports tables. Opens ReturnDialog.
- **Authority:** Hidden for Cashiers. Cashiers keep "Request Return" (notification flow). Manager/Accountant/System Admin see "Initiate Return" (direct partial return).
- **Backend:** `POST /api/sales/:id/process-partial-return` (Manager, Accountant, System Admin). Body: `{ items: [{ saleItemId, quantity }] }`. Creates sale_return_items, restores stock.
- **sale_return_items table:** Migration run. Tracks partial returns.

### 3. Daily Summary Logic

- **Backend:** `GET /api/sales/reports/summary` now subtracts approved sale_return_items from Total Revenue. Net revenue = sum(completed sales) - sum(refunds).
- **byBranch and byPayment:** Also reflect net amounts after refunds.

### 4. Navigation

- **Sales Reports:** Moved to Finance group. Accountant added to route and sidebar.

---

## [2025-02-17] [Agent: Cursor] - POS Vulnerability & Logic Audit

### 1. Button Debouncing (Test 4)

- **Confirm Payment Dialog:** Pay button opens confirmation; Confirm button shows "Processing..." and is disabled during API request
- **Dialog:** Cannot close (Cancel disabled, outside click blocked) while `isSubmitting`
- **Prevents:** Double-click / impatient clicks creating duplicate sales

### 2. Manager Override for Price Discounts (Test 2)

- **Backend:** `POST /api/auth/verify-manager` – Verifies Manager credentials, returns short-lived `overrideToken`
- **Backend:** `POST /api/sales` accepts optional `unitPrice` per item; if `unitPrice < retailPrice` and user is Cashier, requires `X-Manager-Override` header with valid token
- **Frontend:** Price edit in basket (click amount + pencil) – any role can edit; Cashier with discount triggers ManagerAuthDialog before Pay
- **Flow:** Cashier edits price below retail → Clicks Pay → ManagerAuthDialog → Manager enters credentials → Confirm → Sale proceeds

### 3. Negative Stock (Already Implemented)

- **POST /api/sales:** Rejects sale if `requested_qty > current_stock` with clear error message

### 4. Partial Returns Proposal

- **File:** `database/migrations/PROPOSAL_sale_return_items.sql`
- **Current:** Returns are all-or-nothing
- **Proposal:** `sale_return_items` table for item-level returns; API changes documented in migration comment

### 5. API Docs

- Added `POST /api/auth/verify-manager` and `X-Manager-Override` header to sales create

---

## [2025-02-17] [Agent: Cursor] - Sidebar Collapsible Dropdown Groups

### Frontend

- **AppSidebar:** Restructured navigation with collapsible groups (dropdowns):
  - **Inventory:** Inventory, Stock Alerts, Purchase Orders
  - **Sales:** Transactions, Recent Sales, Sales Reports
  - **Finance:** Expenses, Reports
  - **Suppliers:** Suppliers
  - **Admin:** User Management, Logs, Database Settings
- Dashboard and Settings remain standalone at top
- Groups expand/collapse with chevron; active route auto-opens its group
- When sidebar collapsed: flattened icon-only links with tooltips

---

## [2025-02-17] [Agent: Cursor] - Secure Sales Return (Notification-Based)

### 1. Flow Change

- **Before:** ManagerAuthDialog popup for credentials
- **After:** Cashier requests return → Notification to Manager → Manager approves in their account (no credential popup)

### 2. Backend

- **POST /api/sales/:id/request-return:** Cashier creates return_request + notification for Manager
- **POST /api/sales/:id/approve-return:** Manager only; processes return (restores stock, marks returned)
- **POST /api/sales/:id/reject-return:** Manager rejects request
- **return_requests table:** sale_id, requested_by, status (pending/approved/rejected), approved_by
- **notifications:** Added `return_request` type and `sale_id` column

### 3. Frontend

- **Transactions, RecentSales, SalesReports:** Return button calls `requestReturn` (no popup)
- **NotificationBell:** Manager sees return_request with Approve/Reject buttons
- **Removed:** ManagerAuthDialog

### 4. Database

- **Migration:** `add_return_requests.sql` – return_requests table; notifications type + sale_id

---

## [2025-02-17] [Agent: Cursor] - Product Image: Camera, Device, URL

### Frontend

- **ProductImageInput:** New component in `components/inventory/ProductImageInput.tsx` with three image source options:
  - **Take photo:** Opens device camera (mobile) or file picker with camera option (desktop)
  - **From device:** File picker for local images (jpg, png, etc.)
  - **Paste URL:** Input for https image URLs
- **Integration:** Replaced Image URL input in Add Product dialog (Inventory) with ProductImageInput
- **Data URLs:** Camera and file selections are converted to base64 data URLs; API accepts imageUrl string (unchanged)

---

## [2025-02-17] [Agent: Cursor] - Real-Time Notification System

### 1. Database

- **Migration:** `database/migrations/add_notifications.sql` – creates `notifications` table (type, message, branch, role_id, product_id) and `notification_reads` table (user_id, notification_id) for per-user read state

### 2. Backend

- **Models:** `Notification.js`, `NotificationRead.js` (Sequelize)
- **Service:** `notificationService.js` – `createNotification(type, message, branch, roleId, productId?)`, `createStockAlert(type, message, branch, productId?)` for Manager + Inventory Staff
- **Sales hook:** After a sale, if product stock hits threshold (0 = out_of_stock, ≤ lowThreshold = low_stock), creates notifications for Manager and Inventory Staff
- **APIs:** `GET /api/notifications` – unread notifications by role/branch; `PATCH /api/notifications/:id/read` – mark as read

### 3. Frontend

- **NotificationBell:** Popover in AppHeader; shows unread count badge; Out of Stock (red icon), Low Stock (yellow icon); "time ago" via date-fns; polling every 60s
- **Visibility:** Manager and Inventory Staff only
- **API:** `api.notifications.list()`, `api.notifications.markRead(id)`

### 4. API_DOCS

- Documented notifications endpoints

---

## [2025-02-17] [Agent: Cursor] - Product Image URL and Supplier Column

### 1. Database

- **Migration:** `database/migrations/add_product_image_url.sql` – adds `image_url VARCHAR(500) NULL` to products table

### 2. Backend

- **Product model:** Added `imageUrl` field (maps to `image_url`)
- **Products API:** GET returns `imageUrl`; POST and PUT accept `imageUrl` (optional)

### 3. Frontend

- **AddProductDialog (Inventory):** New "Image URL" input; sends `imageUrl` to API
- **Inventory table:** Added "Supplier" column using `supplierName` from API
- **POS (Transactions):** Product cards show `product.imageUrl` when present; fallback to Package icon on load failure or when null

### 4. API_DOCS

- Documented `imageUrl` in products GET, POST, PUT

---

## [2025-02-17] [Agent: Cursor] - Automated Tests (Vitest + Supertest)

### 1. Backend Test Infrastructure

- **App refactor:** Express app moved to `backend/src/app.js` (exported) for supertest; `server.js` imports app and runs listen + cron
- **Dependencies:** vitest, supertest, cross-env (devDependencies)
- **Config:** `backend/vitest.config.js` – Node environment, setup file, 15s timeout
- **Scripts:** `npm run test`, `npm run test:watch`, `npm run test:setup`
- **Test DB:** `scripts/setupTestDb.js` creates `sami_trading_test` and runs schema/migrations

### 2. Test Suite (5 scenarios, 8 tests)

- **Test 1 – Ghost Stock:** Reconciliation from 100→92; product_stock=92; stock_adjustments has -8 reconciliation; Manager sees loss in audit trail
- **Test 2 – Atomic Race:** Two concurrent sales of last unit; one succeeds, one fails with "Insufficient stock"; stock ends at 0
- **Test 3 – Branch Isolation:** Inventory Staff (Sabiyan) receives 403 when trying to receive/adjust stock at Konel
- **Test 4 – Net Profit:** Sale $150, COGS $100, expense $20 → Revenue 150, COGS 100, Gross 50, Expenses 20, Net 30
- **Test 5 – Paper Trail:** Audit trail filterable by date, branch, user; contains Who/What/When/Where for reconciliation

### 3. Audit Trail Enhancements

- **GET /api/inventory/audit-trail** – New query params: `?branch=&from=&to=&userId=` (or `adjustedBy`)
- Response now includes `quantityBefore` and `adjustedById` for full audit message construction

---

## [2025-02-17] [Agent: Cursor] - Workflow Automation: Purchase Orders, Scheduled Reports, Configurable Categories

### 1. Configurable Expense Categories

- **Migration:** `database/migrations/add_expense_categories_config.sql` – creates `expense_categories` table; migrates expenses from ENUM to FK
- **Model:** `ExpenseCategory.js`
- **APIs:** `GET /api/expenses/categories` – list categories; `GET/POST/PUT/DELETE /api/admin/expense-categories` – admin CRUD
- **Expense create:** Validates `categoryId` against expense_categories

### 2. Configurable Adjustment Types

- **Migration:** `database/migrations/add_adjustment_types_config.sql` – creates `adjustment_types` table; changes stock_adjustments.adjustment_type from ENUM to VARCHAR
- **Model:** `AdjustmentType.js`
- **APIs:** `GET /api/inventory/adjustment-types` – list types; `GET/POST /api/admin/adjustment-types` – admin list/create
- **Inventory adjust:** Validates adjustmentType against adjustment_types; uses `is_positive` / `is_reconciliation` for delta

### 3. Purchase Orders

- **Migration:** `database/migrations/add_purchase_orders.sql` – creates `purchase_orders` and `purchase_order_items` tables
- **Models:** `PurchaseOrder.js`, `PurchaseOrderItem.js`
- **APIs:** `POST /api/purchase-orders` – create (draft); `GET /api/purchase-orders` – list; `GET /api/purchase-orders/:id` – get; `PUT /api/purchase-orders/:id` – update draft; `POST /api/purchase-orders/:id/receive` – mark received, creates restock adjustments
- **Frontend:** Purchase Orders page (list, create, receive); Stock Alerts "Create Purchase Order" action; sidebar nav

### 4. Suggested Order Quantity

- **GET /api/inventory/suggested-orders** – Low-stock items with `suggestedQuantity` from formula: `max(0, (avgDailySales * leadTimeDays) + lowThreshold - currentQuantity)`
- **Extended low-stock:** Response now includes `suggestedQuantity`, `estimatedCost`, `supplierId`
- **Frontend:** Low-Stock Alerts table shows Suggested Qty and Est. Cost columns

### 5. Scheduled Reports

- **Job:** `backend/src/jobs/scheduledReports.js`
- **Cron:** Daily 7:00 AM (yesterday summary); Monday 8:00 AM (weekly P&L); 1st of month 8:00 AM (monthly P&L)
- **Email:** Uses `REPORT_EMAIL` (comma-separated) and existing SMTP config
- **Content:** Revenue, transactions, top products (daily); P&L by branch (weekly/monthly)

### Run migrations:

```bash
cd backend && node scripts/runMigration.js ../database/migrations/add_adjustment_types_config.sql
cd backend && node scripts/runMigration.js ../database/migrations/add_purchase_orders.sql
```

---

## [2025-02-17] [Agent: Cursor] - Reporting Capabilities: Trends, Inventory Turnover, Branch Comparison

### 1. Inventory Snapshots (Foundation)

- **Migration:** `database/migrations/add_inventory_snapshots.sql` – creates `inventory_snapshots` table (snapshot_date, branch, total_value)
- **Model:** `backend/src/models/InventorySnapshot.js`
- **Cron job:** `backend/src/jobs/inventorySnapshot.js` – runs daily at 23:55, stores inventory value per branch
- **Purpose:** Enables inventory value over time and average inventory for turnover calculations

### 2. Trend Analysis APIs and UI

- **GET /api/reports/trends/revenue** – Revenue by month (last N months)
- **GET /api/reports/trends/expenses** – Expenses by month with byCategory breakdown
- **GET /api/reports/trends/inventory-value** – Inventory value by month (from snapshots)
- **Frontend:** Reports page – new "Trends" tab with LineChart for revenue, expenses, inventory value (last 12 months)

### 3. Inventory Turnover

- **GET /api/reports/inventory-turnover** – COGS / Average Inventory, turnover ratio, days of inventory
- **Frontend:** Inventory Turnover card on P&L tab (COGS, avg inventory, turnover ratio, days of inventory)

### 4. Branch Comparison Report

- **GET /api/reports/branch-comparison** – Konel vs Sabiyan side-by-side (revenue, COGS, gross profit, margin %, expenses, net profit, transactions, inventory value)
- **Frontend:** Reports page – new "Branch Comparison" tab with table

### Run migration:

```bash
mysql -u root -p sami_trading < database/migrations/add_inventory_snapshots.sql
```

---

## [2025-02-17] [Agent: Cursor] - Business Rules: Negative Stock Validation, Supplier Lead Time, Reorder Notifications

### 1. Negative Stock Validation

- **Backend:** `POST /api/inventory/adjust` now rejects adjustments that would drive stock below 0 (returns 400 with message: "Adjustment would result in negative stock. Current: X, change: Y. Maximum allowed reduction: X.")
- **Removed:** Silent clamping to 0; adjustments must be valid or are rejected
- **Frontend:** Existing error handling surfaces the 400 message to the user in both Stock Adjustment and Reconciliation dialogs

### 2. Supplier Lead Time and Product-Supplier Linkage

- **Migration:** `database/migrations/add_supplier_lead_time_and_product_supplier.sql` – adds `lead_time_days` to suppliers, `supplier_id` to products
- **Supplier model:** New `leadTimeDays` (nullable) – average days from order to delivery
- **Product model:** New `supplierId` (nullable FK to suppliers)
- **APIs:** Suppliers create/update accept `leadTimeDays`; Products create/update accept `supplierId`
- **GET /api/products:** Response includes `supplierName`, `leadTimeDays` when product has a supplier
- **GET /api/inventory/low-stock:** Response includes `supplierName`, `leadTimeDays`, `suggestedOrderByDate` (today + leadTimeDays) when product has a supplier with lead time set
- **Frontend:** Low-Stock Alerts table shows Supplier and Order By columns; Product/Supplier types updated in api.ts

### 3. Automatic Reorder Notifications

- **Cron job:** `backend/src/jobs/lowStockNotification.js` – runs daily at 8:00 AM
- **Logic:** Queries low-stock items (quantity <= lowThreshold), logs to console; when `NOTIFICATION_EMAIL` and SMTP credentials are set, sends email
- **Dependencies:** Added `node-cron`, `nodemailer` to backend
- **Env vars (optional):** `NOTIFICATION_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

### Run migration:

```bash
mysql -u root -p sami_trading < database/migrations/add_supplier_lead_time_and_product_supplier.sql
```

---

## [2025-02-17] [Agent: Cursor] - Security Implementation: Rate Limiting, Account Lockout, Refresh Tokens, Audit Logging

### 1. Rate Limiting

- **express-rate-limit:** Global 200 req/15min per IP; auth endpoints 10 req/15min
- **Backend:** `backend/src/middleware/rateLimit.js`; applied in server.js and auth routes

### 2. Account Lockout

- **Migration:** `database/migrations/security_add_lockout.sql` – adds `failed_login_attempts`, `locked_until` to users
- **Logic:** 5 failed attempts → 15 min lockout (configurable via `LOCKOUT_THRESHOLD`, `LOCKOUT_DURATION_MINUTES`)
- **Response:** `423 Locked` with `lockedUntil` when account is locked

### 3. Refresh Tokens

- **Migration:** `database/migrations/security_add_refresh_tokens.sql` – creates `refresh_tokens` table
- **Endpoints:** `POST /api/auth/refresh`, `POST /api/auth/logout`
- **Login response:** Now returns `token`, `refreshToken`, `expiresIn` (access token 15 min default)
- **Frontend:** api.ts retries on 401 with refresh; AuthContext stores refreshToken; logout revokes server-side

### 4. Audit Logging

- **Migration:** `database/migrations/security_add_audit_logs.sql` – creates `audit_logs` table
- **Events:** login_success, login_failed, account_locked, logout, refresh_token_used, user_created
- **API:** `GET /api/admin/audit-logs` – query by action, userId, from, to, limit
- **Logs page:** System Admin can view and filter audit logs

### Run migrations (in order):

```bash
mysql -u root -p sami_trading < database/migrations/security_add_lockout.sql
mysql -u root -p sami_trading < database/migrations/security_add_refresh_tokens.sql
mysql -u root -p sami_trading < database/migrations/security_add_audit_logs.sql
```

---

## [2025-02-17] [Agent: Cursor] - Inventory Enhancements: Reconciliation, Waste UI, Asset Report, Low-Stock Badge

### 1. Stock Reconciliation (Auditing)

- **ReconciliationDialog:** Physical count input, computes difference vs system stock, calls `POST /api/inventory/adjust` with `adjustmentType: "reconciliation"` and `quantityChange` (signed)
- **Backend:** Extended adjust endpoint to support `reconciliation` and `return_to_supplier`; reconciliation uses `quantityChange` (can add or remove)
- **Migration:** `database/migrations/add_reconciliation_return_adjustment_types.sql` – adds `reconciliation`, `return_to_supplier` to `stock_adjustments.adjustment_type` ENUM

### 2. Waste/Damage UI

- Replaced single MinusCircle button with **DropdownMenu:** Record Damage, Record Expiry, Return to Supplier
- All three call backend with respective `adjustmentType`

### 3. Accountant Asset Report

- **API:** `GET /api/reports/inventory-valuation` – joins products and product_stock, returns `totalValue` and `byBranch` (Konel, Sabiyan)
- **Dashboard:** Inventory Asset Value card for Accountant and Manager (Total Global, Konel, Sabiyan)

### 4. Low-Stock Alert Badge for Inventory Staff

- **API:** `GET /api/inventory/low-stock` now allows Inventory Staff (auto-filters by their branch)
- **Sidebar:** Red badge on Inventory nav item when any product at staff's branch is below threshold

### Impact

- Inventory Staff can reconcile physical counts, record expiry and returns, and see low-stock alerts
- Accountant sees total asset value for valuation reports

---

## [2025-02-17] [Agent: Cursor] - Demo Categories Replaced with Placeholders

- **Seed data:** Beverages, Dairy, Household, Personal Care, Snacks replaced with "General" + "Category 2–5" placeholders
- **Reason:** User will define actual categories for Sami General Trading
- **How to add real categories:** Inventory page → Categories, or edit `backend/scripts/seedData.js` and run `npm run seed:data -- --force`

---

## [2025-02-17] [Agent: Cursor] - POS Redesign (Reference Layout)

### Scope

Transactions page redesigned to match reference POS layout. Tax and discount deferred for later.

### Changes

- **Product display:** Table replaced with responsive grid of product cards (image placeholder, name, price)
- **Category tabs:** Horizontal scrollable category filter (All + categories from API)
- **Search:** Placeholder updated to "Search items here..."
- **Checkout panel:** Restyled with "Checkout" header, order list with trash/QTY/price per row
- **Buttons:** Cancel Order (clear basket), Hold Order (save to localStorage), Pay (Br X.XX) with total
- **Hold Order:** Saves current basket to localStorage; Restore/Discard banner when order is held
- **Layout:** Two-column split (products ~2/3, checkout ~1/3) with improved overflow handling

### Deferred

- Tax and discount (Phase 2) – to be implemented later

### Impact

- POS matches reference design for faster cashier workflow
- Hold Order allows pausing to serve another customer

---

## [2025-02-17] [Agent: Cursor] - Currency Changed to Ethiopian Birr

### Scope

All currency displays switched from USD ($) to Ethiopian Birr (Br).

### Changes

- **lib/utils.ts:** Added `CURRENCY_SYMBOL = "Br"` and `formatBirr(value, decimals)` helper
- **Transactions, Expenses, Reports, SalesReports, Inventory:** All amount displays use `formatBirr()`
- **mockData.ts:** Currency strings updated to Br
- **public/assets/birr-sign.png:** Birr symbol image saved for future use (e.g. receipts, headers)

### Impact

- Receipts, reports, expenses, sales, and inventory values now show "Br 1,234.56" format
- System is localized for Ethiopian market

---

## [2025-02-17] [Agent: Cursor] - Demo Data Seed Script

### Added

- **backend/scripts/seedData.js:** Comprehensive seed script for demo data
  - Users: manager, accountant, cashier_konel, cashier_sabiyan, inventory_konel, inventory_sabiyan (password: Demo@123)
  - Categories: Beverages, Snacks, Dairy, Household, Personal Care
  - Products: 10 items with SKU, cost/retail/wholesale prices
  - Product stock: Per-branch quantities for Konel and Sabiyan
  - Suppliers: 3 suppliers with contact details
  - Sales: 4 sample transactions across both branches
  - Expenses: 7 records (Rent, Utility, Salary, Misc)
- **npm run seed:data:** Run seed script. Use `--force` to clear and re-seed products, sales, expenses
- **database/phase4_sales.sql:** Added `updated_at` to sale_items for Sequelize compatibility

### Impact

- New deployments can populate demo data for testing and demos
- All demo users share password: Demo@123

---

## [2025-02-17] [Agent: Cursor] - Branch Selector: Read-Only for Cashier and Inventory Staff

### Scope

Cashier and Inventory Staff are locked to their assigned branch. They should not see a branch selector that lets them switch branches.

### Changes

- **BranchContext:** Added `isBranchLocked` and fixed `branch`/`branchParam` to user's assigned branch for Cashier and Inventory Staff. `setBranch` is a no-op for these roles.
- **AppHeader:** For Cashier and Inventory Staff, show read-only branch label (Store icon + branch name) instead of BranchSelector dropdown. Manager, Accountant, System Admin retain the full selector.

### Impact

- Cashier and Inventory Staff see their branch as a non-editable label in the header
- All data (Transactions, Inventory) is automatically scoped to their branch via BranchContext
- No confusion from a selector that appears to allow switching when backend would reject it

---

## [2025-02-17] [Agent: Cursor] - Admin Renamed to System Admin, Branch Access for Global Roles

### Scope

- Renamed role "Admin" to "System Admin" across database, backend, frontend, and documentation
- System Admin, Manager, and Accountant can access both branches (Konel, Sabiyan)

### Database

- **Migration:** `database/migrations/rename_admin_to_system_admin.sql` for existing deployments
- **Schema:** `database/schema.sql` updated for fresh installs (role seed: System Admin)

### Backend

- `backend/src/routes/admin.js`: `requireRole("System Admin")`
- `backend/scripts/seedAdmin.js`: Role lookup and console messages updated to "System Admin"

### Frontend

- `App.tsx`: Protected routes for /admin, /logs, /database-settings use `allowedRoles={["System Admin"]}`
- `AppSidebar.tsx`: Nav items (User Management, Logs, Database Settings) use `roles: ["System Admin"]`
- `AppHeader.tsx`: BranchSelector now shown to System Admin (removed Admin exception) so they can access both branches

### Documentation

- API_DOCS.md, SYSTEM_LOGIC_REFERENCE.md, PROJECT_STATUS.md: All "Admin" role references updated to "System Admin"

### Impact

- Existing admin user continues to work; role name comes from `roles` table (run migration for existing DBs)
- System Admin sees BranchSelector with All Branches, Konel, Sabiyan options

---

## [2025-02-17] [Agent: Cursor] - Sales & POS Refactor (SYSTEM_LOGIC_REFERENCE Compliance)

### Backend (Sales Controller)

- **Atomic transaction:** Sale header → sale_items → product_stock decrement in single transaction
- **Row-level locking:** ProductStock rows locked (FOR UPDATE) during validation to prevent overselling
- **Atomic decrement:** `ProductStock.decrement()` instead of read-then-update
- **Post-sale:** Unique `transaction_id` generated (TXN-{branch}-{id}-{timestamp})
- **Receipt data:** Response includes `receiptData` object for thermal print layout

### Frontend (POS / Transactions)

- **Branch-scoped stock:** Products fetched with effective branch (Cashier's branch or Manager's selection)
- **Receipt:** Displays `transactionId` when available, fallback to sale id

### Impact

- Stock decremented immediately after sale (per spec)
- No race conditions on concurrent sales
- Receipt-ready data with unique transaction ID

---

## [2025-02-16] [Agent: Cursor] - Phase 2: Foundation & User Management

### Database

- Created `database/schema.sql` with `roles` and `users` tables (many-to-one)
- Seeded 5 roles: Admin, Manager, Cashier, Inventory Staff, Accountant

### Backend (Node.js + Express + MySQL + Sequelize)

- **Auth:** POST `/api/auth/login` - validates credentials, returns JWT
- **Auth:** GET `/api/auth/me` - returns current user from JWT
- **Middleware:** `verifyToken` - JWT verification
- **Middleware:** `requireRole(...roles)` - RBAC route protection
- **Admin:** POST `/api/admin/users` - create employees (Bcrypt password hashing)
- **Admin:** GET `/api/admin/users` - list users
- **Admin:** GET `/api/admin/roles` - list roles for dropdown
- Environment variables: JWT*SECRET, DB*\*, FRONTEND_URL

### Frontend (React + TypeScript + Vite)

- **Login Page:** Clean form, error handling ("Invalid credentials")
- **Auth Context:** Token storage, login/logout, session restoration
- **Protected Routes:** Redirect to `/login` if not logged in
- **Role Protection:** "Access Denied" for unauthorized role (e.g. Cashier on `/admin`)
- **Admin Dashboard:** User table, Add User form (username, email, password, firstName, lastName, role, branch)
- **API Service:** Centralized `frontend/src/services/api.ts`
- **Sidebar:** "User Management" link for Admin only
- **Header:** User avatar, logout dropdown

### Impact

- Full auth flow operational
- Admin can create employees with hashed passwords
- RBAC enforced on backend and frontend

---

## [2025-02-16] [Agent: Cursor] - Hollow Shell (Phase 2 Complete)

### Frontend

- **Empty dashboard** for all roles (Manager, Cashier, etc.) – no mock data
- **Role-based sidebar** – Cashier sees only Dashboard + Transactions (no User Management / Add User)
- **Role-based routes** – Inventory/Transactions/Expenses/Reports restricted by role
- **Empty states** – Inventory, Transactions, Expenses, Reports show "Coming soon" placeholders

### Database

- **Phase 3 schema** – `database/phase3_products.sql` adds `categories` and `products` tables, ready for inventory data

### Security

- Cashier cannot access /admin or see Add User button
- Manager sees empty dashboard; Reports/Inventory/Transactions/Expenses show placeholders

---

## [2025-02-16] [Agent: Cursor] - Phase 3: Inventory Management Module

### Database

- **suppliers** – name, phone, email, address
- **product_stock** – product_id, branch, quantity, low_threshold (per-branch stock)
- **stock_adjustments** – audit log for restock, damaged, expired
- **products** – added retail_price, wholesale_price

### Backend

- Products CRUD, categories
- UC-INV-01: Receive stock (branch selection)
- Stock adjustment: damaged/expired (mandatory reason)
- Low-stock thresholds (Manager)
- Suppliers CRUD (Manager)

### Frontend

- **Product Catalog** – searchable grid, category filter, total stock across branches
- **Stock Adjustment Form** – Restock (receive) / Damaged/Expired with reason
- **Supplier Management** – register suppliers (Manager)
- **Heat Map Dashboard** – low-stock alerts (Manager), red highlight
- **Branch-level monitoring** – Konel/Sabiyan columns, real-time sync

---

## [2025-02-16] [Agent: Cursor] - Centralized Multi-Branch Architecture

### Role-Based Visibility

- **Inventory Staff:** Quantities and product names only. No cost/price. Branch locked to their branch.
- **Manager:** Full financial view (cost, retail value), both branches, audit trail, global overview.

### Inventory Staff (Operational View)

- Recent Activity dashboard – today's stock changes at their branch
- Product Registration – name, category, SKU (no cost fields)
- Stock-In – Receive goods, branch locked to user's branch
- Waste/Damage Log – record damaged/expired with mandatory reason

### Manager (Strategic View)

- Global Overview – total cost value, retail value, by-branch breakdown
- Audit Trail – who changed stock, when, what
- Supplier Management, Low-Stock Alerts
- Cost vs Selling Price visibility

---

## [2025-02-16] [Agent: Cursor] - Phase 4: Sales Management Module

### Database

- **sales** – branch, payment_method, total_amount, cashier_id, status
- **sale_items** – sale_id, product_id, quantity, unit_price, subtotal

### Backend

- UC-CASH-01: Record sale with stock validation and real-time depletion
- UC-CASH-02: Process returns, restore stock
- Payment methods: Cash, Bank Transfer, Mobile Agent
- Sales summary for Manager (daily/monthly, by branch)

### Frontend

- **POS (Transactions)** – Search products, add to basket, live totaling, payment selection, complete sale, digital receipt
- **Returns** – Process returns from recent sales (Cashier + Manager)
- **Sales Reports** – Manager: total revenue, transaction count, by-branch, date range, return actions

---

## [2025-02-17] [Agent: Cursor] - Phase 5: Role & Route Correction, Branch Scoping, Expenses, Financial Reports, Print Receipt

### Role & Route Correction

- **Admin:** Restricted to /users (admin), /logs, /database-settings only. Removed from /sales-reports, /expenses, /inventory-valuation, /reports, /suppliers, /inventory, /transactions.
- **Manager:** Only role that sees Profit, Cost, and financial data. Inventory overview, low-stock, audit-trail, sales summary now Manager-only.
- **New pages:** Logs, Database Settings (Admin placeholders).

### Branch Scoping (Multi-Branch)

- **BranchSelector** in Navbar: Global, Konel, Sabiyan. Stored in BranchContext.
- **Backend:** All API controllers accept `branch` query param. Sales, Stock, Expenses filtered by branch when provided.

### Expense Module (Phase 5)

- **Database:** `expenses` table (id, category, amount, date, branch, description). Run `database/phase5_expenses.sql`.
- **Backend:** GET/POST /api/expenses, GET /api/expenses/summary.
- **Frontend:** Accountant dashboard to log expenses (Rent, Utility, Salary, Misc), summary table with date range.

### Financial Analytics

- **GET /api/reports/profit-loss:** Total Revenue, COGS (products.cost_price), Operating Expenses, Net Profit.
- **Reports page:** Recharts "Revenue vs. Expense" bar chart.

### Print Receipt

- "Print Receipt" button in Sales Dialog. Uses `window.print()` with CSS @media print for 58mm/80mm thermal receipt layout.
