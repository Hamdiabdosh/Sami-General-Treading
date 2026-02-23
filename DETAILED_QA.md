# Detailed Q&A — Sami General Trading

> Answers to specific questions about Manager vs Admin, multi-branch logic, expenses, alerts, and deployment.

---

## 1. The Manager vs. Admin Split

**Question:** In the current UI, is the Admin dashboard completely separate from the Manager dashboard? Can the Admin still see sales totals, or are they restricted to only managing users and system logs?

**Answer:** The split is **not** fully implemented. Admin and Manager currently share most business features.

| Feature                    | Admin         | Manager      |
| -------------------------- | ------------- | ------------ |
| User Management (`/admin`) | ✅ Only Admin | ❌ No access |
| Sales Reports              | ✅ Yes        | ✅ Yes       |
| Inventory                  | ✅ Yes        | ✅ Yes       |
| Stock Alerts               | ✅ Yes        | ✅ Yes       |
| Transactions (POS)         | ✅ Yes        | ✅ Yes       |
| Suppliers                  | ✅ Yes        | ✅ Yes       |
| Expenses                   | ✅ Yes        | ✅ Yes       |
| Reports                    | ✅ Yes        | ✅ Yes       |

**Current behavior:**

- Admin has access to **everything** Manager has, plus User Management.
- There is no separate "Admin-only" dashboard that restricts Admin to users/system logs.
- To enforce a true Business vs. Technical split, Admin would need to be removed from routes like Sales Reports, Inventory, Stock Alerts, Suppliers, and Expenses.

---

## 2. Multi-Branch Logic

**Question:** How does the Manager switch between views? Do they see a "Global" dashboard with totals for both stores combined, or is there a toggle to view "Konel Branch Only" vs. "Sabiyan Branch Only"?

**Answer:** The system uses a **global view** by default. There is **no branch filter/toggle** in the UI.

**Sales Reports:**

- Shows **Total Revenue** (both branches combined)
- Shows **Transaction Count** (both branches)
- Shows **Konel Branch** and **Sabiyan Branch** as separate summary cards
- Transaction list includes a Branch column but no filter to show "Konel only" or "Sabiyan only"
- The API supports `?branch=Konel` or `?branch=Sabiyan`, but the frontend does not expose this

**Inventory:**

- Product catalog shows stock for both branches (Konel and Sabiyan columns)
- Manager's Global Overview shows `totalCostValue`, `totalRetailValue`, and `byBranch` (Konel/Sabiyan breakdown)
- No UI toggle to filter by branch

**To add branch filtering:** Add a dropdown or tabs (e.g. "All | Konel | Sabiyan") and pass the selected branch to the API `branch` query parameter.

---

## 3. Financial Data (The Accountant)

**Question:** Has the Expense Tracking part been built yet? Can the Accountant enter costs like rent, electricity, or employee salaries to calculate Net Profit?

**Answer:** **No.** Expense tracking is not implemented.

**Current state:**

- The Expenses page (`/expenses`) exists and is protected for Admin, Manager, and Accountant
- It shows a placeholder: _"Record and track business expenses. Financial data will appear here once recorded."_
- No database table for expenses
- No API endpoints for creating or listing expenses
- No Net Profit calculation (Revenue − Expenses)

**To build it:** Add an `expenses` table (e.g. date, category, amount, description, branch), CRUD APIs, and an Expenses form. Then extend Reports to show Net Profit = Total Revenue − Total Expenses.

---

## 4. Inventory Alerts

**Question:** Does the system already have notification logic that flags a product when it hits a "Low Stock" threshold?

**Answer:** **Yes.** Low-stock logic is implemented, but only as a **dashboard/list view**, not as push notifications.

**How it works:**

- `product_stock` has `low_threshold` per product per branch
- Manager sets the threshold in the Inventory page (per product, per branch)
- `GET /api/inventory/low-stock` returns products where `quantity <= low_threshold`
- **Stock Alerts** page (`/inventory/alerts`) shows a heat map table of all low-stock items
- **Dashboard** shows a preview of the first 5 low-stock items for Admin/Manager

**What is not implemented:**

- No email/SMS/push notifications when stock goes low
- No real-time alerts or badge counts in the sidebar
- Alerts are only visible when the user opens the Stock Alerts page or Dashboard

---

## 5. Deployment & Hardware

### 5a. Deployment

**Question:** Is the system currently running on a local server (localhost), or has it been deployed to a cloud provider so both branches can access the same database over the internet?

**Answer:** **Local only.** The system runs on localhost.

- **Frontend:** `http://localhost:8080` (or Vite default)
- **Backend API:** `http://localhost:3001` (or `VITE_API_URL` in `.env`)
- **Database:** MySQL on localhost
- No cloud deployment configuration (e.g. Vercel, Railway, AWS, Docker) is present
- Both branches would need to be on the same network or the app would need to be deployed to a server reachable over the internet

---

### 5b. Receipts

**Question:** Are receipts just digital pop-ups (Dialogs), or is there integration with a physical thermal receipt printer?

**Answer:** **Digital only.** Receipts are shown in a Dialog (modal) popup.

- After a sale, a "Sale Complete" dialog shows Receipt #, Date, Branch, Payment Method, line items, and Total
- There is a "Close" button but no "Print" button
- No integration with thermal printers (e.g. ESC/POS, browser print API, or printer drivers)

**To add printing:** Options include:

- `window.print()` with a printable receipt layout
- A thermal printer library (e.g. `node-thermal-printer`, `escpos`) if the backend or a local service drives the printer
- A "Print Receipt" button that opens a print-friendly view

---

## Summary Table

| Topic                         | Status     | Notes                                              |
| ----------------------------- | ---------- | -------------------------------------------------- |
| Admin vs Manager split        | ⚠️ Partial | Admin sees all Manager features + User Management  |
| Branch toggle (Konel/Sabiyan) | ❌ No      | Global view only; API supports filter, UI does not |
| Expense tracking              | ❌ No      | Placeholder page only                              |
| Low-stock alerts              | ✅ Yes     | Dashboard/list; no push notifications              |
| Cloud deployment              | ❌ No      | Localhost only                                     |
| Thermal receipt printer       | ❌ No      | Digital dialog only                                |

---

_Generated from codebase inspection. Last updated: 2025-02-16_
