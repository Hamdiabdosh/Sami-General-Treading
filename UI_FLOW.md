# Sami General Trading - UI Flow Documentation

## Login Page (`/login`)

- **File:** `frontend/src/pages/Login.tsx`
- **Auth:** Public (redirects to `/` if already logged in)
- **Flow:** User enters username/password → POST `/api/auth/login` → On success: store JWT + refreshToken, redirect to previous page or `/`
- **Error handling:** Displays "Invalid credentials", "Account locked..." (423), "Too many requests" (429), or backend error message

---

## Protected Routes

- **Component:** `frontend/src/components/auth/ProtectedRoute.tsx`
- **Behavior:**
  - Not logged in → Redirect to `/login`
  - Logged in but wrong role (e.g. Cashier on `/admin`) → "Access Denied" message with link to Dashboard

---

## BikeRiderSpinner (Loading Component)

- **File:** `frontend/src/components/loading/BikeRiderSpinner.tsx`
- **Purpose:** Custom loading spinner with bike rider animation; wheels rotate for motion
- **Props:** `size` (small | medium | large), `colorScheme` (light | dark | auto), `speed` (slow | normal | fast), `showBackground`
- **Used in:** App (LoginOrRedirect), ProtectedRoute, Inventory, Suppliers
- **Accessibility:** `role="status"`, `aria-label="Loading"`, `aria-live="polite"`; respects `prefers-reduced-motion`

---

## Dashboard Pages (all require login)

| Page              | Path                 | Roles                        | Notes                                                                                                                            |
| ----------------- | -------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Index             | `/`                  | All                          | Role-based dashboard; content varies by role (see Dashboard section below)                                                       |
| Inventory         | `/inventory`         | Manager, Inventory Staff     | Product catalog, stock, overview (Manager only)                                                                                  |
| Stock Alerts      | `/inventory/alerts`  | Manager, Inventory Staff     | Low-stock heat map; branch filter (Manager); Suggested Qty, Est. Cost; "Create Purchase Order" links to PO page                 |
| Purchase Orders   | `/purchase-orders`   | Manager, Inventory Staff     | List POs; create from suggested orders; receive PO (restock)                                                                     |
| Transactions      | `/transactions`      | Manager, Cashier             | POS, basket, grid/list view, price edit (discounts require Manager auth for Cashier), confirm before pay, receipt, Print Receipt |
| Recent Sales      | `/recent-sales`      | Manager, Cashier, Accountant | Date range presets; list sales; process returns (UC-CASH-02); empty state with links to Transactions, Sales Reports             |
| Sales Reports     | `/sales-reports`     | Manager, Accountant          | Revenue, transactions, by-branch; date presets; process partial returns; empty state with links to Transactions/Recent Sales; help text for Initiate return |
| Expenses          | `/expenses`          | Manager, Accountant          | Log expenses (Rent, Utility, Salary, Supplies, Misc), summary table                                                              |
| Reports           | `/reports`           | Manager, Accountant          | Profit & Loss (with margin %), Trends, Branch Comparison, Reconciliation                                                         |
| Suppliers         | `/suppliers`         | Manager                      | Supplier CRUD; Save & Add Another; client-side search; improved empty state                                                      |
| Settings          | `/settings`          | All                          | Theme, profile                                                                                                                   |
| User Management   | `/admin`             | Admin only                   | User CRUD                                                                                                                        |
| Logs              | `/logs`              | Admin only                   | Audit logs (login, logout, account locked, user created); filters: action, from, to                                              |
| Database Settings | `/database-settings` | Admin only                   | DB config placeholder                                                                                                            |

---

## Dashboard (`/`) – Role-Based

- **File:** `frontend/src/pages/Index.tsx`
- **Components:** `frontend/src/components/dashboard/` – WelcomeCard, QuickLinksGrid, role-specific dashboards
- **Behavior:** Switches on `user.role` and renders the appropriate dashboard component

| Role            | Widgets                                                                      | APIs Used                                                                       |
| --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Manager         | Welcome, Today's Sales, Inventory Valuation, Low-Stock Alerts, Quick links (9 items); loading skeletons and error Retry | `sales.getSummary`, `reports.getInventoryValuation`, `inventory.getLowStock`    |
| Cashier         | Welcome, Today's Sales (count + revenue), Quick links (POS, Recent Sales)    | `sales.list` (today's date range)                                               |
| Accountant      | Welcome, Inventory Valuation, This Month (Expenses, Net Profit), Quick links | `reports.getInventoryValuation`, `expenses.getSummary`, `reports.getProfitLoss` |
| Inventory Staff | Welcome, Low-Stock Alerts (branch), Quick links (Inventory, Alerts, POs)     | `inventory.getLowStock` (branch filter)                                         |
| System Admin    | Welcome, User count, Recent audit activity (last 5), Quick links             | `admin.getUsers`, `admin.getAuditLogs`                                          |
| Fallback        | Welcome only                                                                 | —                                                                               |

---

## Admin Dashboard (`/admin`)

- **File:** `frontend/src/pages/Admin/AdminDashboard.tsx`
- **Fetches:** `GET /api/admin/users`, `GET /api/admin/roles`
- **Displays:** Table of users (name, username, email, role, branch, status)
- **Add User:** Dialog form with firstName, lastName, username, email, password, role, branch → POST `/api/admin/users`
- **Error handling:** "Username already exists", "Email already exists", or backend error message

---

## Sidebar Navigation

- **File:** `frontend/src/components/layout/AppSidebar.tsx`
- **Admin:** Dashboard, User Management, Logs, Database Settings, Settings only
- **Manager:** Full nav (Inventory, Stock Alerts, Transactions, Recent Sales, Sales Reports, Expenses, Reports, Suppliers)
- **Inventory Staff:** Dashboard, Inventory (with low-stock badge), Stock Alerts, Purchase Orders
- **BranchSelector:** In header for non-Admin roles (Global, Konel, Sabiyan)

---

## Header

- **File:** `frontend/src/components/layout/AppHeader.tsx`
- **Shows:** BranchSelector (non-Admin), search, theme toggle, NotificationBell (Manager, Inventory Staff only), user avatar, Log out
- **NotificationBell:** Fetches from `GET /api/notifications`; polling every 60s; Popover with message + "time ago"; Out of Stock (red icon), Low Stock (yellow icon); click to mark read via `PATCH /api/notifications/:id/read`

---

## Expenses Page (`/expenses`)

- **Fetches:** GET `/api/expenses`, GET `/api/expenses/summary` (with branch, from, to)
- **Date range:** Preset buttons (This Month, Last Month, This Quarter, Last 12 Months) plus custom date inputs
- **Add Expense:** Dialog with category, amount (Br), date, branch, description → POST `/api/expenses`
- **Save & Add Another:** Button keeps dialog open after save; resets amount, date, description; refetches list
- **Displays:** Summary cards (total, by branch, by category), expense records table with sort (date, amount, category), description tooltip, category filter, pagination (20 per page)

---

## Reports Page (`/reports`)

- **Date range:** Preset buttons (This Month, Last Month, This Quarter, Last 12 Months) plus custom date inputs
- **Print Report:** Button triggers `window.print()`; `@media print` hides sidebar, header, preset buttons, tab buttons
- **Tabs:** Profit & Loss (with Gross/Net Margin %), Trends, Branch Comparison, Reconciliation
- **P&L tab:** Fetches GET `/api/reports/profit-loss`, GET `/api/reports/inventory-turnover` (with branch, from, to); displays Gross Margin % and Net Margin %
- **Displays:** Total Revenue, COGS, Operating Expenses, Gross Profit, Net Profit; Inventory Turnover card (COGS, avg inventory, turnover ratio, days of inventory); Recharts bar chart (Revenue vs Expense)
- **Trends tab:** Fetches GET `/api/reports/trends/revenue`, `/trends/expenses`, `/trends/inventory-value` (last 12 months)
- **Displays:** Line charts for revenue, expenses, inventory value over time
- **Branch Comparison tab:** Fetches GET `/api/reports/branch-comparison` (from, to)
- **Displays:** Side-by-side table Konel vs Sabiyan (revenue, COGS, gross profit, margin %, expenses, net profit, transactions, inventory value)
- **Reconciliation tab:** Fetches GET `/api/reports/reconciliation` (from, to, branch)
- **Displays:** Sales total, COGS, expenses, inventory value (current and by branch), gross/net profit, transaction count

---

## Inventory (`/inventory`)

- **Product Registration:** Add Product, Add Category (Manager sees cost/retail/wholesale); products can have optional supplierId
- **Product Image:** ProductImageInput offers three options: Take photo (camera), From device (file picker), or paste image URL; supports data URLs (base64) and https URLs
- **Stock-In:** Receive Stock (PackagePlus) per product
- **Waste/Damage:** Dropdown (Record Damage, Record Expiry, Return to Supplier)
- **Reconciliation:** ClipboardList button → ReconciliationDialog (physical count, reason) → adjusts to match
- **Validation:** Adjustments that would drive stock negative are rejected with 400; error message displayed in dialog
- **Manager:** Overview, Audit Trail, Low-Stock Alerts, Set Threshold
- **Inventory Staff:** Recent Activity, branch-locked; Low-stock badge on sidebar when items below threshold

---

## Secure Sales Return (Notification-Based)

- **Request flow:** Cashier clicks Return → POST /api/sales/:id/request-return → Creates return_request + notification for Manager
- **Approve flow:** Manager sees notification in NotificationBell → Clicks Approve → POST /api/sales/:id/approve-return (Manager session)
- **Reject flow:** Manager clicks Reject → POST /api/sales/:id/reject-return
- **Where:** Transactions (POS), Recent Sales, Sales Reports — all use "Request return"; Manager approves from NotificationBell

---

## Transactions (POS) (`/transactions`)

- **Fetches:** GET `/products?branch={branch}&categoryId={id}&search={q}`, GET `/products/categories`
- **Layout:** Product grid (cards) + category tabs; Checkout panel (order list, Subtotal, Discount input, Tax, Total, Payment Method)
- **Tax & Discount:** Global tax rate from `VITE_TAX_RATE_PERCENT` (default 15%). Order-level discount (Br amount) reduces subtotal before tax. Formula: taxable = subtotal - discount; tax = taxable × rate%; total = taxable + tax.
- **Flow:** Click product card → add to basket; adjust QTY with +/-; optional Discount (Br); Cancel Order (clear), Hold Order (localStorage), Pay (Br X.XX)
- **Hold Order:** Saves basket and discountAmount to localStorage; Restore/Discard banner when order is held
- **Receipt:** Displays `transactionId` (TXN-{branch}-{id}-{ts}), sale items, Subtotal, Discount (if any), Tax, Total
- **Print Receipt** button in Sale Complete dialog – uses `window.print()` with @media print CSS for 58mm/80mm thermal receipt

## Logs Page (`/logs`)

- **File:** `frontend/src/pages/Logs.tsx`
- **Fetches:** GET `/api/admin/audit-logs` (query: action, from, to, limit)
- **Displays:** Table of audit logs (time, action, user, IP, success, details)
- **Filters:** Action dropdown, date range (from/to), Apply button
- **Roles:** System Admin only

---

## Recent Sales (`/recent-sales`)

- **Date range:** Preset buttons (This Month, Last Month, This Quarter, Last 12 Months) plus custom date inputs
- **Fetches:** GET `/sales?from=&to=&limit=50&branch={branch}` – list sales in date range (branch filter from BranchContext)
- **Displays:** Table of sales (ID, Date, Branch, Amount, Payment, Status)
- **Returns:** Process return button (POST `/sales/:id/return`) – restores stock for completed sales
- **Empty state:** Icon, explanation, links to Transactions and Sales Reports
- **Roles:** Manager (all branches), Cashier (assigned branch only), Accountant

---

## Stock Alerts (`/inventory/alerts`)

- **Branch filter:** Manager sees branch selector in header; data filters by selected branch (Global, Konel, Sabiyan)
- **Fetches:** GET `/api/inventory/low-stock?branch=` (branch from BranchContext)
- **Displays:** Heat map table (Product, Category, Branch, Current, Threshold, Suggested Qty, Est. Cost, Supplier, Order By)
- **Create PO:** Link to Purchase Orders page

---

## Suppliers (`/suppliers`)

- **Add Supplier:** Dialog with name, phone, email, address, lead time; Save & Add Another keeps dialog open
- **Search:** Client-side filter by name, phone, or email
- **Empty state:** Icon, description; "No suppliers match your search" when filtered list empty
