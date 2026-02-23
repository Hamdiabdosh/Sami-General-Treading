/**
 * Setup test database: create sami_trading_test and run schema/migrations.
 * Run: npm run test:setup
 * Requires: DB_USER, DB_PASSWORD, DB_HOST, DB_PORT from env (or .env)
 */

import dotenv from "dotenv";
dotenv.config();

import { createConnection } from "mysql2/promise";
import { readFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_NAME = process.env.DB_NAME || "sami_trading_test";
const DB_USER = process.env.DB_USER || "root";
const DB_PASSWORD = process.env.DB_PASSWORD || "";
const DB_HOST = process.env.DB_HOST || "localhost";
const DB_PORT = parseInt(process.env.DB_PORT || "3306", 10);

const SCHEMA_ORDER = [
  join(__dirname, "../../database/schema.sql"),
  join(__dirname, "../../database/phase3_products.sql"),
  join(__dirname, "../../database/phase3_inventory.sql"),
  join(__dirname, "../../database/migrations/add_reconciliation_return_adjustment_types.sql"),
  join(__dirname, "../../database/migrations/add_adjustment_types_config.sql"),
  join(__dirname, "../../database/phase4_sales.sql"),
  join(__dirname, "../../database/phase5_expenses.sql"),
  join(__dirname, "../../database/migrations/add_expense_categories_config.sql"),
  join(__dirname, "../../database/migrations/add_supplies_expense_category.sql"),
  join(__dirname, "../../database/migrations/security_add_refresh_tokens.sql"),
  join(__dirname, "../../database/migrations/security_add_audit_logs.sql"),
  join(__dirname, "../../database/migrations/security_add_lockout.sql"),
  join(__dirname, "../../database/migrations/add_inventory_snapshots.sql"),
  join(__dirname, "../../database/migrations/add_purchase_orders.sql"),
  join(__dirname, "../../database/migrations/add_supplier_lead_time_and_product_supplier.sql"),
  join(__dirname, "../../database/migrations/rename_admin_to_system_admin.sql"),
  join(__dirname, "../../database/migrations/add_product_image_url.sql"),
  join(__dirname, "../../database/migrations/alter_product_image_url_to_text.sql"),
  join(__dirname, "../../database/migrations/add_sale_tax_and_discount.sql"),
];

async function main() {
  let conn;
  try {
    conn = await createConnection({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      multipleStatements: true,
    });

    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);

    for (const filePath of SCHEMA_ORDER) {
      let sql = await readFile(filePath, "utf-8");
      sql = sql
        .replace(/USE\s+sami_trading\s*;?/gi, `USE \`${DB_NAME}\`;`)
        .replace(/CREATE DATABASE IF NOT EXISTS sami_trading/gi, `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
      try {
        await conn.query(sql);
      } catch (err) {
        if (err.code === "ER_DUP_FIELDNAME" || err.code === "ER_DUP_KEYNAME" || err.code === "ER_COLUMN_EXISTS" || err.code === "ER_DUP_ENTRY") {
          console.warn(`  [skip] ${filePath.split(/[/\\]/).pop()}: ${err.message}`);
        } else {
          console.error(`Error in ${filePath}:`, err.message);
          throw err;
        }
      }
      console.log(`  Applied: ${filePath.split(/[/\\]/).pop()}`);
    }

    console.log(`\nTest database "${DB_NAME}" is ready.`);
  } finally {
    if (conn) await conn.end();
  }
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
