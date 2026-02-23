/**
 * Run a SQL migration file
 * Usage: node scripts/runMigration.js <migration-file>
 * Example: node scripts/runMigration.js ../../database/migrations/add_adjustment_types_config.sql
 */

import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import sequelize from "../src/config/database.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function runMigration() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node scripts/runMigration.js <migration-file>");
    process.exit(1);
  }
  const path = join(__dirname, "..", file.startsWith("..") ? file : file);
  try {
    const sql = readFileSync(path, "utf8");
    const statements = sql
      .split(";")
      .map((s) => s.replace(/--.*$/gm, "").trim())
      .filter((s) => s && !s.toUpperCase().startsWith("USE "));
    await sequelize.authenticate();
    console.log("Running migration:", path);
    for (const stmt of statements) {
      if (stmt) {
        await sequelize.query(stmt + ";");
        console.log("OK:", stmt.substring(0, 60) + (stmt.length > 60 ? "..." : ""));
      }
    }
    console.log("Migration completed.");
  } catch (err) {
    console.error("Migration failed:", err.message);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

runMigration();
