SYSTEM_LOGIC_REFERENCE: Sami General Trading

1. System Architecture & Context
   Business Goal: Digital transformation of a general trading business across two physical branches (Konel and Sabiyan).

Architecture: Layered Architecture (React Frontend → Node/Express API → MySQL Database).

State Management: Centralized database as the single source of truth for both branches.

2. Authentication & Security Logic (RBAC)
   The system uses Role-Based Access Control. Access is determined by the role_id and the user's assigned branch.

Logic Flow:
Login: User submits credentials → Backend validates with bcrypt.compare → JWT is generated containing userId, role, and branch.

Authorization: Middleware checks the JWT on every request.

Role-Specific Scoping (The "Standard" Split):

System Admin: Technical oversight only. Cannot view profit/sales totals. Access to User Management and System Logs. Can access both branches (Konel, Sabiyan).

Manager: Business oversight. Full access to Sales, Inventory, and Financial reports for both branches. Can access both branches.

Cashier: Limited to the POS (Point of Sale) for their assigned branch. Branch selector is hidden; branch shown as read-only in header.

Inventory Staff: Limited to product registration and stock updates for their assigned branch. Branch selector is hidden; branch shown as read-only in header.

Accountant: Full access to Expenses and Financial summaries. Can access both branches.

3. Inventory & Multi-Branch Stock Logic
   The system tracks stock independently per branch but manages products globally.

Data Structure:
products: Global item details (name, cost_price, selling_price).

product_stock: Pivot table mapping product_id to branch with a quantity field.

Logic Flow:
Stock In: Inventory Staff adds stock → System checks if product_id exists for that branch in product_stock. If yes, quantity += new_amount. If no, create a new record.

Branch Filtering: Any "View Stock" request must include a branch filter. The Manager sees a "Global" view which is the SUM(quantity) of all records for that product.

Stock Adjustments: Every manual change (Damage/Expired) creates a record in stock_adjustments with a reference to the branch and staff_id for audit trails.

4. Sales & POS Logic (The Transaction Engine)
   The sales module is a real-time bridge between the storefront and the warehouse.

Logic Flow:
Selection: Cashier selects item → System verifies product_stock for that item at the Cashier's specific branch.

Validation: If requested_qty > stock_qty, the sale is blocked.

Execution (Atomic Transaction):

A record is created in sales (Header).

Multiple records are created in sale_items (Line items).

The product_stock for that branch is immediately decremented.

Post-Sale: A unique transaction_id is generated. A receipt data object is returned to the frontend for the thermal print layout.

5. Financial & Expense Logic (The Profit Engine)
   This module calculates the health of the business.

Logic Flow:
Expense Recording: Accountant logs expenses (Rent, Salary, Utilities) tagged by branch.

Cost of Goods Sold (COGS): Calculated as Quantity_Sold \* products.cost_price.

Gross Profit: Total_Sales_Revenue - COGS.

Net Profit: Gross_Profit - Total_Expenses.

The Logic Rule: All financial calculations must support a "By Branch" view and a "Consolidated" view.

6. Dashboard & Reporting Logic
   The system uses Recharts for visual data.

Daily Sales: SUM(total_amount) from sales where created_at is today.

Top Products: COUNT(sale_items) grouped by product_id, ordered by descending.

Low Stock Alerts: A query that finds all product_stock records where quantity <= low_threshold.

7. Print Logic (Standard Output)
   Receipts: Triggered post-sale. Uses a CSS @media print template specifically formatted for 58mm/80mm thermal paper.

Reports: Manager can print a "Stock Status" report, which renders a clean table without the sidebar/navbar.
