# Sami General Trading — Project Status

> Answers to key questions about what is already functional in the system.

---

## 1. Infrastructure & Database

### The Schema

**Yes.** The MySQL database is initialized with all required tables:

| Table               | Purpose                                                               |
| ------------------- | --------------------------------------------------------------------- |
| `roles`             | System Admin, Manager, Cashier, Inventory Staff, Accountant           |
| `users`             | Linked to roles via `role_id`; includes `branch` (Konel/Sabiyan)      |
| `categories`        | Product grouping                                                      |
| `products`          | SKU, name, cost_price, retail_price, wholesale_price                  |
| `product_stock`     | Quantity per product per branch (Konel/Sabiyan)                       |
| `stock_adjustments` | Audit log for restock, damaged, expired                               |
| `suppliers`         | Contact details for replenishment                                     |
| `sales`             | Transaction header (branch, payment_method, total_amount, cashier_id) |
| `sale_items`        | Line items per sale                                                   |

**Branches:** Konel and Sabiyan are modeled as `ENUM` values in `users`, `product_stock`, `stock_adjustments`, and `sales`. Stock is tracked per branch in `product_stock`.

**Schema files (run in order):**

1. `database/schema.sql` — roles, users
2. `database/phase3_products.sql` — categories, products
3. `database/phase3_inventory.sql` — suppliers, product_stock, stock_adjustments
4. `database/phase4_sales.sql` — sales, sale_items

### The Connection

**Yes.** The Node.js backend uses Sequelize with MySQL. Configuration is in `backend/src/config/database.js` via env vars: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`.

---

## 2. Authentication & Security (Phase 2 Status)

### The Login

**Yes.** There is a working login page (`frontend/src/pages/Login.tsx`) that:

- Accepts username and password
- Calls `POST /api/auth/login`
- Receives a JWT token and user object
- Stores the token and redirects to the dashboard

### Role Enforcement

**Yes.** Role-based access is enforced on both backend and frontend:

- **Backend:** `requireRole("System Admin")`, `requireRole("Manager", "Cashier")`, etc. in route middleware. Non-authorized roles get `403`.
- **Frontend:** `ProtectedRoute` with `allowedRoles` shows "Access Denied" if a Cashier visits `/admin` or other restricted pages.
- **Sidebar:** Cashier sees only Dashboard + Transactions. System Admin sees User Management, Logs, Database Settings. Manager sees Inventory, Stock Alerts, Sales Reports, Suppliers, etc.

### Password Hashing

**Yes.** Passwords are hashed with Bcrypt (10 salt rounds) before saving. The `users` table stores `password_hash`, not plain text. Login uses `bcrypt.compare()` to validate credentials.

---

## 3. Inventory & Branch Logic (Phase 3 Status)

### Product Catalog

**Yes.** Products can be created and saved to the database via:

- `POST /api/products` — name, SKU, category, cost/retail/wholesale prices
- Product catalog page with search, category filter, and stock per branch

### Branch Differentiation

**Yes.** When receiving stock (restock) or recording adjustments (damaged/expired):

- **Inventory Staff:** Branch is locked to their assigned branch.
- **Manager/System Admin:** Can choose Konel or Sabiyan.
- Stock is stored in `product_stock` with `(product_id, branch)`.

### The Manager View

**Yes.** Managers have:

- **Global Overview** — total cost value, retail value, by-branch breakdown (`GET /api/inventory/overview`)
- **Audit Trail** — who changed stock, when, what (`GET /api/inventory/audit-trail`)
- **Low-Stock Alerts** — heat map of products below threshold per branch
- **Product catalog** — total stock across both branches (Konel + Sabiyan columns)

---

## 4. Sales & Transactions (Phase 4 Status)

### The POS Interface

**Yes.** The Transactions page (`/transactions`) is a full POS:

- Search products by name or SKU
- Add items to a basket (cart)
- Adjust quantity with +/- buttons
- Remove items from basket
- Select payment method (Cash, Bank Transfer, Mobile Agent)
- "Complete Sale" button to finalize

### Stock Sync

**Yes.** On sale completion:

- Backend validates stock per branch
- Creates `sale` and `sale_items` records
- Deducts quantity from `product_stock` in a transaction
- Returns `400` if insufficient stock

### Receipts

**Yes.** After a sale:

- Sale gets an auto-increment `id` (transaction ID)
- Receipt dialog shows: Receipt #, Date, Branch, Payment Method, line items, total
- Recent sales list with option to process returns

---

## 5. Tools & Environment

### Cursor Setup

Project rules are in place (`.cursor/rules` or user rules) for:

- Frontend: React, API consumption, component structure
- Backend: Django/DRF (note: this project uses Node.js + Express, not Django)
- Shared: CHANGELOG, API_DOCS, UI_FLOW

### The Frontend

**Tailwind CSS + shadcn/ui (Radix UI).** The frontend uses:

- React 18, TypeScript, Vite
- Tailwind CSS for styling
- shadcn/ui components (Button, Input, Select, Table, Dialog, etc.)
- Lucide React icons
- Recharts for charts (e.g. Sales Reports)

---

## Summary Table

| Area                     | Status | Notes                          |
| ------------------------ | ------ | ------------------------------ |
| Database schema          | ✅     | All phases applied             |
| MySQL connection         | ✅     | Sequelize + mysql2             |
| Login + JWT              | ✅     | Token stored, session restored |
| Role enforcement         | ✅     | Backend + frontend             |
| Bcrypt passwords         | ✅     | 10 salt rounds                 |
| Product catalog          | ✅     | CRUD, categories               |
| Branch stock             | ✅     | Per-branch in product_stock    |
| Manager total stock view | ✅     | Overview + audit trail         |
| POS (cart, sale)         | ✅     | Search, basket, payment        |
| Stock deduction on sale  | ✅     | Atomic transaction             |
| Receipt / transaction ID | ✅     | Sale id, receipt dialog        |
| UI library               | ✅     | Tailwind + shadcn/ui           |

---

_Generated from codebase inspection. Last updated: 2025-02-16_
