# 🎓 Examiner's Final Report
## Sami General Trading — Retail Management System
**Examiner:** Lead Examiner · Antigravity Evaluation Board
**Date:** February 20, 2026
**Technology Stack:** React 18 / TypeScript (frontend) · Node.js / Express / Sequelize (backend) · MySQL (database)
**Project Scope:** Multi-branch POS, Inventory, Finance, and Reporting system for a two-branch retail business (Konel, Sabiyan).

---

> [!IMPORTANT]
> This report follows a "harsh and thoughtful" standard. "It works" is the **bare minimum**. Each dimension evaluates *how* it works, *where* it fails under pressure, and *whether* the implementation is production-ready.

---

## Dimension 1 — Logic Integrity

### ✅ Atomic Transaction Handling (STRONG)

The sale creation flow (`POST /api/sales`) uses a **three-phase database transaction** with explicit row-level locks:

```javascript
// Phase 1: Lock stock rows to prevent race conditions
const stock = await ProductStock.findOne({
  where: { productId, branch },
  lock: t.LOCK.UPDATE,  // ← Prevents concurrent overselling
  transaction: t,
});
// Phase 2: Validate stock availability
if (stock.quantity < quantity) → rollback
// Phase 3: Decrement + create sale items atomically
```

This is **textbook ACID compliance**. Concurrent requests to the same branch/product cannot oversell because `SELECT ... FOR UPDATE` holds the row lock for the transaction's duration.

### ✅ Zero-Stock Guard (STRONG)

The `stock.quantity < quantity` check on line 107 of [sales.js](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/routes/sales.js) correctly blocks sales before the transaction commits. A zero-quantity edge case is handled — a sale of 0 items is rejected by the `totalAmount <= 0` guard on line 131.

### ✅ Return Integrity (STRONG)

The return system implements a two-step workflow:
1. **Cashier** requests a return (`POST /sales/:id/request-return`) — creates a `ReturnRequest` with status `pending`
2. **Manager** approves (`POST /sales/:id/approve-return`) — stock is restored atomically within a new transaction

Duplicate return requests for the same sale are blocked:
```javascript
const existing = await ReturnRequest.findOne({ where: { saleId, status: 'pending' } });
if (existing) → 400 "Return already requested"
```
Partial returns also correctly track `quantityReturned` cumulatively per `saleItemId`, preventing over-refunding.

### ⚠️ WEAKNESS #1 — Sale Status is Binary (`completed` / `returned`) (MEDIUM)

The `Sale.status` ENUM only has two values. After a **partial** return, the sale status remains `completed`; only when all items are fully returned does it flip to `returned`. This is logically correct in code but creates a **UI reporting gap** — a Cashier or Manager viewing the sales list cannot immediately distinguish between "fully completed," "partially returned," and "fully returned" sales without drilling into the line items. A third status value `partially_returned` would close this gap.

### ⚠️ WEAKNESS #2 — Manager Override Token Not Stored (MEDIUM)

When a Cashier uses a Manager override token to apply a discount, the `overrideToken` is verified on-the-fly but **not persisted to the `AuthorizationLog`** within the sale creation path. The `AuthorizationLog` is written for return approvals but is *absent* from the discount path. This means that months later, an auditor cannot determine *which Manager* authorized a specific discounted sale:

```javascript
// In sales.js, hasValidOverride is set, but managerId from decoded token is never saved
const decoded = jwt.verify(overrideHeader, JWT_SECRET);
if (decoded.purpose === 'price_override' && decoded.role === 'Manager') {
  hasValidOverride = true;
  // ← decoded.managerId is available but never logged
}
```

**This is a paper-trail gap in the financial audit chain.**

### ⚠️ WEAKNESS #3 — Profit-Loss Calculation Ignores Refunds (MEDIUM)

In [reports.js](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/routes/reports.js), the profit-loss calculation uses raw `sale.totalAmount` which includes the full sale value, but does **not subtract approved `SaleReturnItem.subtotalRefunded` amounts** from revenue. The `sales/reports/summary` endpoint in [sales.js](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/routes/sales.js) *does* subtract refunds correctly, but `reports/profit-loss` does not replicate this logic. This means the P&L figure can overstate revenue whenever partial returns occur.

---

## Dimension 2 — Security Posture

### ✅ JWT Architecture (STRONG)

The authentication system implements a mature dual-token pattern:
- **Access token**: 15-minute expiry, signed with `JWT_SECRET`
- **Refresh token**: 7-day expiry, stored as a **SHA-256 hash** in the database (never the raw token)
- **Rotation**: On each refresh, the old token is revoked (`revoked: true`) before issuing a new one
- **Revocation on logout**: Refresh token is revoked synchronously at logout

This is production-grade session management. The decision to store token *hashes* rather than cleartext tokens in the database demonstrates real security awareness.

### ✅ Account Lockout (STRONG)

A configurable brute-force lockout is implemented:
```javascript
const LOCKOUT_THRESHOLD = parseInt(process.env.LOCKOUT_THRESHOLD || '5', 10);
const LOCKOUT_DURATION_MINUTES = parseInt(process.env.LOCKOUT_DURATION_MINUTES || '15', 10);
```
After 5 failed attempts, the account is locked for 15 minutes. Importantly, the lockout state is **database-persisted** (not in-memory), meaning it survives server restarts. This is the correct approach.

### ✅ RBAC is Server-Enforced (STRONG)

Every sensitive route uses [verifyToken](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/middleware/auth.js#10-46) + [requireRole(...)](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/middleware/roleCheck.js#1-22) middleware applied **at the router level**, not just conditionally inside handlers. The [admin.js](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/routes/admin.js) router applies both middlewares globally:
```javascript
router.use(verifyToken);
router.use(requireRole('System Admin'));
```
This means even if a handler forgets to check roles, the router-level guard catches it. **The RBAC is not cosmetic — it is structurally enforced.**

### ✅ Branch Isolation (STRONG)

Cashiers and Inventory Staff are locked to their assigned branch at the **API level**, not just in the UI:
```javascript
if (req.userRole === 'Cashier' && req.user?.branch && branch !== req.user.branch) {
  return res.status(403).json({ error: 'You can only record sales at your assigned branch.' });
}
```

### ✅ Rate Limiting (GOOD)

Auth endpoints are protected with a dedicated `authLimiter` (10 requests per 15 minutes). The global API has a `globalLimiter` (200 req/15 min). This mitigates credential stuffing and DDOS vectors.

### ⚠️ WEAKNESS #4 — Manager Override Token: No Expiry Validation for the Response (MINOR)

The `verify-manager` endpoint issues an override token with a **2-minute** expiry. This is well-designed. However, the [sales.js](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/routes/sales.js) handler only checks `decoded.purpose === 'price_override'` and `decoded.role === 'Manager'`; it does **not** validate that the token hasn't been used before (replay attack vector). A compromised token could be replayed within its 2-minute window for multiple discounted transactions. Storing a `jti` (JWT ID) and marking used tokens would eliminate this.

### ⚠️ WEAKNESS #5 — No Input Sanitization on `reason` Fields (MINOR)

Free-text `reason` fields throughout [inventory.js](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/routes/inventory.js) (stock adjustments) are stored directly. There is no sanitization beyond `.trim()`. While SQL injection is mitigated by Sequelize parameterization, stored XSS through these fields is a risk if they are ever rendered as HTML in receipts or reports without proper escaping.

### ⚠️ WEAKNESS #6 — `verify-manager` Does Not Log Failed Attempts (MINOR)

The `/auth/verify-manager` route does not write to `AuditLog` on invalid credentials. An attacker probing Manager credentials via this endpoint would leave **no forensic trace** in the audit log, unlike `/auth/login` which records every failure.

---

## Dimension 3 — Auditability & Paper Trail

### ✅ Dual Audit System (STRONG)

The project maintains two separate log tables:
1. **`audit_logs`** — authentication events (login, logout, failed attempts, lockout, token refresh)
2. **`authorization_logs`** — business authorization events (return approvals, partial returns)

Both include IP address and User-Agent, enabling forensic reconstruction of *who did what, from where*.

### ✅ Inventory Snapshot Trail (STRONG)

The `inventory_snapshots` table records point-in-time inventory values per branch, enabling the `inventory-turnover` and `trends/inventory-value` reports to use historical data rather than current-only values. This is a professional accounting practice.

### ✅ Stock Adjustment Trail (STRONG)

Every stock change — restocks, damage, reconciliation — creates a `StockAdjustment` record with `quantityBefore` (recalculated as `quantityAfter - quantityChange`), the user who made the change, the reason, and the timestamp. The audit trail endpoint (`GET /api/inventory/audit-trail`) is gated to Managers only.

### ⚠️ WEAKNESS #7 — `quantityBefore` is Derived, Not Stored (MINOR)

In the audit trail response, `quantityBefore` is computed as `a.quantityAfter - a.quantityChange`. This works mathematically but means the database does not store the actual pre-adjustment value. If a data issue corrupts `quantityAfter`, `quantityBefore` becomes unrecoverable. Storing both fields independently would make the audit trail tamper-evident.

---

## Dimension 4 — UX vs. Utility

### ✅ Frontend Route Guard is Properly Implemented (STRONG)

The `ProtectedRoute` component enforces role-based access at the React Router level. The [App.tsx](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/frontend/src/App.tsx) routing matrix maps routes to allowed roles identically to the backend's [requireRole()](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/middleware/roleCheck.js#1-22) middleware — the guards are **not mismatched**, which is a common failure point in full-stack RBAC.

### ✅ Professional Feature Depth (STRONG)

The system goes well beyond a basic CRUD system:
- **Suggested Reorder Quantities** calculated from 30-day rolling average daily sales × supplier lead time
- **Branch Comparison Reports** with gross margin % per branch
- **Real-time low-stock notifications** pushed post-sale (outside transaction boundary, correctly non-blocking)
- **Thermal receipt data** generated per sale with a unique `TXN-{branch}-{id}-{timestamp}` transaction ID
- **Inventory Heat Map** page
- **Dark/Light theme** with a custom `BikeRiderSpinner` loading component — signs of UI polish

### ✅ Migration-Driven Schema Growth (STRONG)

The 19 migration files show that the database was **evolved incrementally** (not redesigned wholesale), which mirrors professional development practice. Each migration addresses a specific feature phase (security, notifications, snapshots, partial returns).

### ⚠️ WEAKNESS #8 — Frontend Role Check Bug in `recent-activity` Endpoint (MEDIUM)

In [inventory.js](file:///c:/Users/Abdosh/Desktop/final%20project/final%20project/backend/src/routes/inventory.js) line 36:
```javascript
const branchFilter = req.user?.role === 'Inventory Staff' ? req.user?.branch : null;
```
`req.user?.role` is **undefined** — the correct field is `req.userRole` (set by the auth middleware). As a result, the Inventory Staff branch filter is **never applied** — all staff see all branches' recent activity regardless of their assignment. This is a functional defect impacting data isolation.

---

## Summary Scorecard

| Dimension | Rating | Key Evidence |
|---|---|---|
| **Logic Integrity** | ⭐⭐⭐⭐☆ (4/5) | Atomic transactions ✅ · Race condition prevention ✅ · P&L refund gap ⚠️ |
| **Security Posture** | ⭐⭐⭐⭐☆ (4/5) | JWT rotation ✅ · DB lockout ✅ · Override replay risk ⚠️ |
| **Auditability** | ⭐⭐⭐⭐☆ (4/5) | Dual log tables ✅ · Snapshots ✅ · Override discount not logged ⚠️ |
| **UX vs. Utility** | ⭐⭐⭐⭐☆ (4/5) | Role guards match backend ✅ · Branch filter bug in inventory ⚠️ |
| **Overall** | **16/20 — Strong Pass** | |

---

## Critical Defects (Must-Fix Before Production)

| # | Defect | File | Severity |
|---|---|---|---|
| 1 | Manager ID from override token not logged — breaks audit chain for discounts | `backend/src/routes/sales.js:59` | 🔴 Critical |
| 2 | P&L revenue not adjusted for partial returns | `backend/src/routes/reports.js:44-54` | 🔴 Critical |
| 3 | `req.user?.role` bug breaks branch isolation for Inventory Staff in recent-activity | `backend/src/routes/inventory.js:36` | 🟠 High |

## Medium Defects (Should-Fix)

| # | Defect | File | Impact |
|---|---|---|---|
| 4 | No `jti` on override token — replay attack within 2-min window | `auth.js:273` | Security |
| 5 | `Sale.status` missing `partially_returned` state | Schema | UX / Reporting |
| 6 | `verify-manager` failures not logged | `auth.js:248` | Audit |

---

## Examiner's Verdict

> **This is a genuinely impressive piece of work for a final project.** The student has demonstrated the ability to translate complex, multi-stakeholder business requirements into working, layered software architecture. The RBAC is structurally enforced — not cosmetic. The transaction model correctly handles race conditions that trip up senior developers. The dual audit log system crosses into professional-grade thinking.
>
> However, the three critical defects identified are **not theoretical** — they represent real operational liability in a production retail environment. Missing the Manager's identity in discounted sale records is a financial compliance failure. The P&L figure overstating revenue due to unaccounted refunds would produce incorrect business decisions. The branch isolation bug allows cross-branch data leakage for Inventory Staff.
>
> **The student demonstrates production-level thinking in 85% of the codebase and junior-level oversights in the remaining 15%.** These gaps are fixable — and the strength of the surrounding architecture means they *should* be fixed, because this system otherwise stands up to professional scrutiny.

### Final Grade: **B+ / Distinction with Conditions**
*Conditions: The three critical defects must be remediated and verified before this system is considered production-ready.*
