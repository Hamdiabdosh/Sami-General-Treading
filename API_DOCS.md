# Sami General Trading - API Documentation

## Base URL

`http://localhost:3001/api` (or `VITE_API_URL` in production)

## Authentication

All protected endpoints require a JWT in the `Authorization` header:

```
Authorization: Bearer <token>
```

---

## Auth Endpoints

### POST /api/auth/login

Authenticate and receive JWT + refresh token.

**Request:**

```json
{
  "username": "string",
  "password": "string"
}
```

**Response (200):**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "hex-string",
  "expiresIn": 900,
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@sami-trading.com",
    "firstName": "System",
    "lastName": "Administrator",
    "role": "System Admin",
    "branch": "Konel"
  }
}
```

**Errors:**

- `400` - Username and password are required
- `401` - Invalid credentials / Account deactivated
- `423` - Account locked (too many failed attempts). Response includes `lockedUntil`
- `429` - Rate limit exceeded (too many requests)

---

### POST /api/auth/refresh

Exchange refresh token for new access token (rotation).

**Request:**

```json
{
  "refreshToken": "string"
}
```

**Response (200):**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "new-hex-string",
  "expiresIn": 900,
  "user": { ... }
}
```

**Errors:**

- `400` - Refresh token is required
- `401` - Invalid or expired refresh token
- `429` - Rate limit exceeded

---

### POST /api/auth/verify-manager

Verify Manager credentials for price override (discounts). Used when Cashier applies a price below retail.
**Request:** `{ "username": "string", "password": "string" }`
**Response (200):** `{ "success": true, "overrideToken": "jwt..." }` — Use overrideToken in `X-Manager-Override` header when creating a sale with discounted items. Token expires in 2 minutes and is **one-time use** (replay attempts return 403).
**Errors:** `401` Invalid credentials, `403` User is not a Manager or token already used. Failed attempts are logged to `audit_logs` with action `verify_manager_failed`.

---

### POST /api/auth/logout

Revoke refresh token. Body: `{ "refreshToken": "string" }`. Returns `{ "success": true }`.

---

### GET /api/auth/me

Returns current user from JWT. Requires authentication. Includes `phone`, `profileImageUrl` when set.

**Response (200):**

```json
{
  "id": 1,
  "username": "admin",
  "email": "admin@sami-trading.com",
  "firstName": "System",
  "lastName": "Administrator",
  "phone": null,
  "profileImageUrl": null,
  "role": "Admin",
  "branch": "Konel"
}
```

### PATCH /api/auth/profile

Update current user's profile (phone, profileImageUrl). Body: `{ "phone": "string", "profileImageUrl": "string" }`. Returns updated user.

---

## Admin Endpoints (System Admin role only)

### GET /api/admin/users

List all users.

**Response (200):**

```json
[
  {
    "id": 1,
    "username": "admin",
    "email": "admin@sami-trading.com",
    "firstName": "System",
    "lastName": "Administrator",
    "role": "System Admin",
    "branch": "Konel",
    "isActive": true,
    "createdAt": "2025-02-16T..."
  }
]
```

---

### POST /api/admin/users

Create new employee.

**Request:**

```json
{
  "username": "string",
  "email": "string",
  "password": "string",
  "firstName": "string",
  "lastName": "string",
  "roleId": 1,
  "branch": "Konel"
}
```

**Response (201):**

```json
{
  "id": 2,
  "username": "manager1",
  "email": "manager@sami-trading.com",
  "firstName": "John",
  "lastName": "Manager",
  "role": "Manager",
  "branch": "Konel",
  "isActive": true,
  "createdAt": "2025-02-16T..."
}
```

**Errors:**

- `400` - Missing required fields / Invalid role / Username already exists / Email already exists
- `403` - Access denied (non-System Admin)

---

### GET /api/admin/audit-logs

List audit logs (System Admin only). Query: `?action=&userId=&from=&to=&limit=`

**Response (200):**

```json
[
  {
    "id": 1,
    "action": "login_success",
    "userId": 1,
    "username": "admin",
    "ipAddress": "::1",
    "userAgent": "Mozilla/5.0...",
    "resourceType": null,
    "resourceId": null,
    "details": null,
    "success": true,
    "createdAt": "2025-02-17T..."
  }
]
```

---

### GET /api/admin/expense-categories

List expense categories (System Admin). Response: `[{ id, name, isSystem, sortOrder }, ...]`

### POST /api/admin/expense-categories

Create expense category. Body: `{ name, sortOrder? }`

### PUT /api/admin/expense-categories/:id

Update expense category. Body: `{ name?, sortOrder? }`

### DELETE /api/admin/expense-categories/:id

Delete category (blocked if in use or if system category).

### GET /api/admin/adjustment-types

List adjustment types (System Admin). Response: `[{ id, name, isPositive, isReconciliation, isSystem }, ...]`

### POST /api/admin/adjustment-types

Create adjustment type. Body: `{ name, isPositive }`

### GET /api/admin/roles

List all roles (for dropdown when creating users).

**Response (200):**

```json
[
  { "id": 1, "name": "System Admin", "description": "Technical control..." },
  { "id": 2, "name": "Manager", "description": "Business control..." },
  { "id": 3, "name": "Cashier", "description": "Records sales..." },
  { "id": 4, "name": "Inventory Staff", "description": "Manages product..." },
  { "id": 5, "name": "Accountant", "description": "Records expenses..." }
]
```

---

## Phase 3: Inventory APIs

### Products (Manager, Inventory Staff, Cashier)

- **GET /api/products** – Product catalog with stock per branch. Query: `?search=&categoryId=&branch=`. Response includes `supplierId`, `supplierName`, `leadTimeDays`, `imageUrl` when product has a supplier/image.
- **POST /api/products** – Register product (name, categoryId, supplierId?, sku, imageUrl?, costPrice, retailPrice, wholesalePrice)
- **PUT /api/products/:id** – Update product (including supplierId, imageUrl)
- **GET /api/products/categories** – List categories
- **POST /api/products/categories** – Create category

### Inventory

- **POST /api/inventory/receive** – UC-INV-01: Receive stock. Body: `{ productId, branch, quantity, reason? }`
- **POST /api/inventory/adjust** – Damaged/expired/return_to_supplier/reconciliation. Body: `{ productId, branch, adjustmentType, quantity?, quantityChange?, reason }`. For reconciliation: use `quantityChange` (signed). For damaged/expired/return_to_supplier: use `quantity` (positive). **Validation:** Rejects adjustments that would drive stock negative (400 with clear message).
- **PUT /api/inventory/threshold/:productId/:branch** – Set low_threshold (Manager)
- **GET /api/inventory/low-stock** – Low-stock alerts (Manager: all branches; Inventory Staff: their branch only). Response includes `supplierName`, `supplierId`, `leadTimeDays`, `suggestedOrderByDate`, `suggestedQuantity`, `estimatedCost`.
- **GET /api/inventory/suggested-orders** – Low-stock items with suggested order quantity from sales + lead time. Query: `?branch=`. Returns `suggestedQuantity`, `avgDailySales`, `orderByDate`, `supplierId`, `estimatedCost`.
- **GET /api/inventory/adjustment-types** – List adjustment types for dropdown (restock, damaged, expired, transfer_in, transfer_out, reconciliation, return_to_supplier). Manager, Inventory Staff.
- **GET /api/inventory/audit-trail** – Stock adjustment audit trail (Manager only). Query: `?branch=&from=&to=&userId=` (or `adjustedBy`). Returns adjustments with productName, branch, type, quantityChange, quantityAfter, quantityBefore, reason, adjustedBy, createdAt.

### Purchase Orders (Manager, Inventory Staff)

- **POST /api/purchase-orders** – Create PO (draft). Body: `{ supplierId, branch, items: [{ productId, quantity, unitCost? }], notes? }`
- **GET /api/purchase-orders** – List POs. Query: `?branch=&status=`
- **GET /api/purchase-orders/:id** – Get PO with items
- **PUT /api/purchase-orders/:id** – Update draft PO
- **POST /api/purchase-orders/:id/receive** – Mark as received; creates restock adjustments and updates product_stock

### Suppliers (Manager)

- **GET /api/suppliers** – List suppliers (includes `leadTimeDays`)
- **POST /api/suppliers** – Create supplier (name, phone, email, address, leadTimeDays?)
- **PUT /api/suppliers/:id** – Update supplier (including leadTimeDays)
- **DELETE /api/suppliers/:id** – Delete supplier

---

## Phase 4: Sales APIs

### Sales (Manager, Cashier)

- **POST /api/sales** – UC-CASH-01: Record sale. Body: `{ branch, paymentMethod, items: [{ productId, quantity, unitPrice? }], discountAmount? }`. Validates stock, deducts from product_stock. **Optional:** `unitPrice` per item; if below retail and user is Cashier, requires `X-Manager-Override` header (from `/auth/verify-manager`). **Optional:** `discountAmount` (Br) – order-level discount applied before tax. Tax is computed as `(subtotal - discountAmount) * TAX_RATE_PERCENT/100`; default tax rate 15% (env `TAX_RATE_PERCENT`). Response includes `subtotalAmount`, `discountAmount`, `taxAmount`, `totalAmount`. When a discount is applied with Manager override, logs to `authorization_logs` with action `price_override_authorized` (userId = Manager who authorized).
- **GET /api/sales** – List sales. Query: `?branch=&from=&to=&limit=`
- **GET /api/sales/:id** – Get sale (receipt)
- **POST /api/sales/:id/request-return** – UC-CASH-02a: Cashier requests return. Creates return_request (pending) and notification for Manager.
- **POST /api/sales/:id/process-partial-return** – Manager/Accountant/System Admin: Direct partial return. Body: `{ items: [{ saleItemId, quantity }] }`. Restores stock; creates sale_return_items; marks sale `partially_returned` or `returned` if all items returned.
- **POST /api/sales/:id/approve-return** – UC-CASH-02b: Manager approves (from their account). Restores stock; marks sale as returned; logs to authorization_logs.
- **POST /api/sales/:id/reject-return** – UC-CASH-02c: Manager rejects the return request.
- **GET /api/sales/reports/summary** – Manager: daily/monthly summary. Query: `?from=&to=`

### Payment Methods

Cash, Bank Transfer, Mobile Agent

---

## Phase 5: Expenses & Financial Reports

### Expenses (Manager, Accountant)

- **GET /api/expenses** – List expenses. Query: `?branch=&from=&to=`
- **GET /api/expenses/categories** – List expense categories (for dropdown)
- **POST /api/expenses** – Create expense. Body: `{ categoryId, amount, date, branch, description? }` (or `category` name for backward compatibility)
- **GET /api/expenses/summary** – Summary by category and branch. Query: `?branch=&from=&to=`

### Reports (Manager, Accountant)

- **GET /api/reports/profit-loss** – Net Profit calculation. Query: `?from=&to=&branch=`. Revenue subtracts approved refunds (SaleReturnItem.subtotalRefunded). Includes sales with status `completed` or `partially_returned`.
  - Returns: totalRevenue, totalCostOfGoodsSold, totalOperatingExpenses, grossProfit, netProfit
- **GET /api/reports/inventory-valuation** – Total asset value (quantity × cost_price). Query: `?branch=`
  - Returns: totalValue, byBranch: { Konel, Sabiyan }
- **GET /api/reports/trends/revenue** – Revenue by month (time series). Query: `?months=12&branch=`
  - Returns: `[{ month, revenue, transactionCount }, ...]`
- **GET /api/reports/trends/expenses** – Expenses by month. Query: `?months=12&branch=`
  - Returns: `[{ month, totalAmount, byCategory }, ...]`
- **GET /api/reports/trends/inventory-value** – Inventory value by month (from daily snapshots). Query: `?months=12`
  - Returns: `[{ month, totalValue, byBranch }, ...]`
- **GET /api/reports/inventory-turnover** – Turnover ratio, days of inventory. Query: `?from=&to=&branch=`
  - Returns: cogs, averageInventoryValue, turnoverRatio, daysOfInventory, inventoryAtStart, inventoryAtEnd
- **GET /api/reports/branch-comparison** – Konel vs Sabiyan side-by-side. Query: `?from=&to=`
  - Returns: period, branches: { Konel, Sabiyan } with revenue, cogs, grossProfit, grossMarginPercent, expenses, netProfit, transactionCount, inventoryValue; summary
- **GET /api/reports/reconciliation** – Match sales, expenses, inventory for consistency. Query: `?from=&to=&branch=`
  - Returns: period, salesTotal, cogs, expenses, inventoryValue, inventoryByBranch, grossProfit, netProfit, transactionCount

### Notifications (Manager, Inventory Staff)

- **GET /api/notifications** – Fetch unread notifications for the user based on role and branch. Manager sees all branches; Inventory Staff sees their branch only.
- **PATCH /api/notifications/:id/read** – Mark a notification as read for the current user.

**Response (GET 200):**

```json
[
  {
    "id": 1,
    "type": "low_stock",
    "message": "Product X is low on stock at Konel (3 left, threshold: 5).",
    "branch": "Konel",
    "productId": 42,
    "createdAt": "2025-02-17T..."
  }
]
```

Types: `low_stock` (yellow icon), `out_of_stock` (red icon).

---

### Branch Filtering

All API endpoints that return branch-specific data accept `?branch=Konel` or `?branch=Sabiyan` to filter results. Omit for all branches.

---

## Scheduled Reports (Background Jobs)

Cron jobs send email reports when `REPORT_EMAIL` (comma-separated) and SMTP are configured:

| Schedule             | Report        | Content                                         |
| -------------------- | ------------- | ----------------------------------------------- |
| Daily 7:00 AM        | Daily Summary | Revenue, transactions, top products (yesterday) |
| Monday 8:00 AM       | Weekly P&L    | Profit-loss for last week, by branch            |
| 1st of month 8:00 AM | Monthly P&L   | Profit-loss for last month                      |

**Env vars:** `REPORT_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

**Tax:** `TAX_RATE_PERCENT` (default 15) – global tax percentage applied to (subtotal - discountAmount) on sales.

---

## Roles

| Role            | Description                                                       |
| --------------- | ----------------------------------------------------------------- |
| System Admin    | Technical control. User accounts, logs, database settings only.   |
| Manager         | Business control. Reports, Suppliers, Inventory, Sales, Expenses. |
| Cashier         | Records sales, prints receipts.                                   |
| Inventory Staff | Product registration, stock updates.                              |
| Accountant      | Business expenses, financial summaries.                           |
