/**
 * Clear all seed/demo data from the database.
 * Preserves: roles, admin user (unless --no-keep-admin).
 * Run: node scripts/clearSeedData.js [--no-keep-admin]
 */

import sequelize from "../src/config/database.js";
import User from "../src/models/User.js";
import SaleItem from "../src/models/SaleItem.js";
import Sale from "../src/models/Sale.js";
import ProductStock from "../src/models/ProductStock.js";
import Product from "../src/models/Product.js";
import Category from "../src/models/Category.js";
import Supplier from "../src/models/Supplier.js";
import Expense from "../src/models/Expense.js";
import StockAdjustment from "../src/models/StockAdjustment.js";
import PurchaseOrder from "../src/models/PurchaseOrder.js";
import PurchaseOrderItem from "../src/models/PurchaseOrderItem.js";
import AuthorizationLog from "../src/models/AuthorizationLog.js";
import RefreshToken from "../src/models/RefreshToken.js";
import InventorySnapshot from "../src/models/InventorySnapshot.js";

const KEEP_ADMIN = !process.argv.includes("--no-keep-admin");
const DEMO_USERNAMES = [
  "manager",
  "accountant",
  "cashier_konel",
  "cashier_sabiyan",
  "inventory_konel",
  "inventory_sabiyan",
];

async function safeDestroy(Model, label) {
  try {
    const count = await Model.count();
    const result = await Model.destroy({ where: {} });
    console.log(`  Cleared ${label} (${result} rows)`);
    return result;
  } catch (err) {
    if (err.original?.code === "ER_NO_SUCH_TABLE" || err.parent?.errno === 1146) {
      console.log(`  Skipped ${label} (table not found)`);
      return 0;
    }
    throw err;
  }
}

async function clearSeedData() {
  try {
    await sequelize.authenticate();
    console.log("Database connected. Clearing seed data...\n");

    // Optional tables (may not exist if migrations not applied)
    try {
      const SaleReturnItem = (await import("../src/models/SaleReturnItem.js")).default;
      await safeDestroy(SaleReturnItem, "sale_return_items");
    } catch {
      console.log("  Skipped sale_return_items (model/table not found)");
    }

    try {
      const ReturnRequest = (await import("../src/models/ReturnRequest.js")).default;
      await safeDestroy(ReturnRequest, "return_requests");
    } catch {
      console.log("  Skipped return_requests (model/table not found)");
    }

    try {
      const NotificationRead = (await import("../src/models/NotificationRead.js")).default;
      await safeDestroy(NotificationRead, "notification_reads");
    } catch {
      console.log("  Skipped notification_reads (model/table not found)");
    }

    try {
      const Notification = (await import("../src/models/Notification.js")).default;
      await safeDestroy(Notification, "notifications");
    } catch {
      console.log("  Skipped notifications (model/table not found)");
    }

    await safeDestroy(SaleItem, "sale_items");
    await safeDestroy(StockAdjustment, "stock_adjustments");
    await safeDestroy(PurchaseOrderItem, "purchase_order_items");
    await safeDestroy(PurchaseOrder, "purchase_orders");
    await safeDestroy(AuthorizationLog, "authorization_logs");
    await safeDestroy(RefreshToken, "refresh_tokens");

    try {
      const OverrideTokenUsed = (await import("../src/models/OverrideTokenUsed.js")).default;
      await safeDestroy(OverrideTokenUsed, "override_token_used");
    } catch {
      console.log("  Skipped override_token_used (model/table not found)");
    }

    try {
      const AuditLog = (await import("../src/models/AuditLog.js")).default;
      await safeDestroy(AuditLog, "audit_logs");
    } catch {
      console.log("  Skipped audit_logs (model/table not found)");
    }

    await safeDestroy(Sale, "sales");
    await safeDestroy(ProductStock, "product_stock");
    await safeDestroy(InventorySnapshot, "inventory_snapshots");
    await safeDestroy(Product, "products");
    await safeDestroy(Expense, "expenses");
    await safeDestroy(Category, "categories");
    await safeDestroy(Supplier, "suppliers");

    // Demo users
    const deletedUsers = await User.destroy({
      where: { username: DEMO_USERNAMES },
    });
    console.log(`  Cleared demo users (${deletedUsers} users: ${DEMO_USERNAMES.join(", ")})`);

    if (!KEEP_ADMIN) {
      const adminDeleted = await User.destroy({
        where: { username: "admin" },
      });
      if (adminDeleted > 0) {
        console.log("  Cleared admin user");
      }
    }

    console.log("\n--- Clear complete ---");
    console.log("Roles preserved. Add real data via the app or import tools.");
    if (KEEP_ADMIN) {
      console.log("Admin user preserved. Run with --no-keep-admin to remove admin as well.");
    }
    process.exit(0);
  } catch (err) {
    console.error("Clear failed:", err);
    process.exit(1);
  }
}

clearSeedData();
