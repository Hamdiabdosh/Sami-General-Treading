/**
 * Seed demo data for Sami General Trading
 * Run: node scripts/seedData.js [--force]
 * --force: Clear and re-seed products, categories, stock, sales, expenses (keeps users)
 * Requires: schema.sql and phase migrations already applied
 */

import bcrypt from "bcrypt";

const FORCE = process.argv.includes("--force");
import sequelize from "../src/config/database.js";
import User from "../src/models/User.js";
import Role from "../src/models/Role.js";
import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";
import ProductStock from "../src/models/ProductStock.js";
import Supplier from "../src/models/Supplier.js";
import Sale from "../src/models/Sale.js";
import SaleItem from "../src/models/SaleItem.js";
import Expense from "../src/models/Expense.js";

const SALT_ROUNDS = 10;
const DEFAULT_PASSWORD = "Demo@123";

async function seedData() {
  try {
    await sequelize.authenticate();
    console.log("Database connected. Seeding data...\n");

    // --- ROLES (should exist from schema.sql) ---
    const roles = await Role.findAll();
    const roleMap = {};
    roles.forEach((r) => (roleMap[r.name] = r.id));
    if (!roleMap["Manager"] || !roleMap["Cashier"]) {
      console.error("Roles not found. Run schema.sql first.");
      process.exit(1);
    }

    // --- USERS (skip if already seeded) ---
    const existingUsers = await User.count();
    if (existingUsers < 2) {
      const hash = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);
      const usersToCreate = [
        { username: "manager", email: "manager@sami-trading.com", firstName: "John", lastName: "Manager", roleId: roleMap["Manager"], branch: "Konel" },
        { username: "accountant", email: "accountant@sami-trading.com", firstName: "Sarah", lastName: "Accountant", roleId: roleMap["Accountant"], branch: "Konel" },
        { username: "cashier_konel", email: "cashier.konel@sami-trading.com", firstName: "Ahmed", lastName: "Cashier", roleId: roleMap["Cashier"], branch: "Konel" },
        { username: "cashier_sabiyan", email: "cashier.sabiyan@sami-trading.com", firstName: "Fatima", lastName: "Cashier", roleId: roleMap["Cashier"], branch: "Sabiyan" },
        { username: "inventory_konel", email: "inventory.konel@sami-trading.com", firstName: "Omar", lastName: "Inventory", roleId: roleMap["Inventory Staff"], branch: "Konel" },
        { username: "inventory_sabiyan", email: "inventory.sabiyan@sami-trading.com", firstName: "Aisha", lastName: "Inventory", roleId: roleMap["Inventory Staff"], branch: "Sabiyan" },
      ];
      for (const u of usersToCreate) {
        const exists = await User.findOne({ where: { username: u.username } });
        if (!exists) {
          await User.create({ ...u, passwordHash: hash });
          console.log(`  Created user: ${u.username}`);
        }
      }
      console.log("Users seeded.\n");
    } else {
      console.log("Users already exist, skipping.\n");
    }

    // --- CATEGORIES ---
    const catCount = await Category.count();
    if (catCount === 0 || FORCE) {
      if (FORCE && catCount > 0) {
        await SaleItem.destroy({ where: {} });
        await Sale.destroy({ where: {} });
        await ProductStock.destroy({ where: {} });
        await Product.destroy({ where: {} });
        await Category.destroy({ where: {} });
      }
      // Placeholder categories – replace with your actual categories via Inventory > Categories or edit this file
      await Category.bulkCreate([
        { name: "General", description: "General merchandise" },
        { name: "Category 2", description: "To be customized" },
        { name: "Category 3", description: "To be customized" },
        { name: "Category 4", description: "To be customized" },
        { name: "Category 5", description: "To be customized" },
      ]);
      console.log("Categories seeded (5 placeholders). Add your real categories via Inventory > Categories.\n");
    } else {
      console.log("Categories already exist, skipping.\n");
    }

    // --- PRODUCTS ---
    const prodCount = await Product.count();
    if (prodCount === 0 || FORCE) {
      if (FORCE && prodCount > 0) {
        await SaleItem.destroy({ where: {} });
        await Sale.destroy({ where: {} });
        await ProductStock.destroy({ where: {} });
        await Product.destroy({ where: {} });
      }
      const categories = await Category.findAll({ order: [["id", "ASC"]] });
      const products = [
        { name: "Mineral Water 500ml", sku: "BEV-001", categoryId: categories[0].id, costPrice: 2.5, retailPrice: 5, wholesalePrice: 4 },
        { name: "Cola 330ml", sku: "BEV-002", categoryId: categories[0].id, costPrice: 3, retailPrice: 6, wholesalePrice: 5 },
        { name: "Orange Juice 1L", sku: "BEV-003", categoryId: categories[0].id, costPrice: 8, retailPrice: 15, wholesalePrice: 12 },
        { name: "Potato Chips 150g", sku: "SNK-001", categoryId: categories[1].id, costPrice: 4, retailPrice: 8, wholesalePrice: 6 },
        { name: "Chocolate Bar 50g", sku: "SNK-002", categoryId: categories[1].id, costPrice: 2, retailPrice: 4, wholesalePrice: 3 },
        { name: "Cookies 200g", sku: "SNK-003", categoryId: categories[1].id, costPrice: 5, retailPrice: 10, wholesalePrice: 8 },
        { name: "Fresh Milk 1L", sku: "DRY-001", categoryId: categories[2].id, costPrice: 6, retailPrice: 12, wholesalePrice: 10 },
        { name: "Yogurt 500g", sku: "DRY-002", categoryId: categories[2].id, costPrice: 4, retailPrice: 8, wholesalePrice: 6 },
        { name: "Dish Soap 500ml", sku: "HSE-001", categoryId: categories[3].id, costPrice: 3, retailPrice: 7, wholesalePrice: 5 },
        { name: "Hand Soap 250ml", sku: "PRC-001", categoryId: categories[4].id, costPrice: 2, retailPrice: 5, wholesalePrice: 4 },
      ];
      const createdProducts = await Product.bulkCreate(products);
      console.log(`Products seeded (${createdProducts.length}).\n`);

      // --- PRODUCT STOCK (both branches) ---
      const stockEntries = [];
      for (const p of createdProducts) {
        stockEntries.push({ productId: p.id, branch: "Konel", quantity: 50 + Math.floor(Math.random() * 100), lowThreshold: 10 });
        stockEntries.push({ productId: p.id, branch: "Sabiyan", quantity: 40 + Math.floor(Math.random() * 80), lowThreshold: 10 });
      }
      await ProductStock.bulkCreate(stockEntries);
      console.log("Product stock seeded (both branches).\n");
    } else {
      console.log("Products already exist, skipping.\n");
    }

    // --- SUPPLIERS ---
    const supCount = await Supplier.count();
    if (supCount === 0 || FORCE) {
      if (FORCE && supCount > 0) {
        await Supplier.destroy({ where: {} });
      }
      await Supplier.bulkCreate([
        { name: "Beverage Distributors Ltd", phone: "+251911234567", email: "orders@bevdist.com", address: "Addis Ababa, Bole" },
        { name: "Snack Wholesale Co", phone: "+251922345678", email: "sales@snackwholesale.com", address: "Addis Ababa, Kazanchis" },
        { name: "Dairy Fresh Ethiopia", phone: "+251933456789", email: "info@dairyfresh.et", address: "Addis Ababa, Merkato" },
      ]);
      console.log("Suppliers seeded (3).\n");
    } else {
      console.log("Suppliers already exist, skipping.\n");
    }

    // --- SALES (sample transactions) ---
    const saleCount = await Sale.count();
    if (saleCount === 0 || FORCE) {
      if (FORCE && saleCount > 0) {
        await SaleItem.destroy({ where: {} });
        await Sale.destroy({ where: {} });
      }
      const products = await Product.findAll({ limit: 5, order: [["id", "ASC"]] });
      if (products.length < 2) {
        console.log("Need at least 2 products for sales. Skipping sales seed.\n");
      } else {
        const cashierKonel = await User.findOne({ where: { username: "cashier_konel" } });
        const cashierSabiyan = await User.findOne({ where: { username: "cashier_sabiyan" } });
        const cashierId = cashierKonel?.id || cashierSabiyan?.id || (await User.findOne({ where: { roleId: roleMap["Cashier"] } }))?.id;

        const p0 = products[0]?.id;
        const p1 = products[1]?.id;
        const p2 = products[2]?.id;
        const p3 = products[3]?.id;
        const p4 = products[4]?.id;

        const salesData = [
          { branch: "Konel", paymentMethod: "Cash", totalAmount: 45, cashierId, items: [{ productId: p0, qty: 3, price: 5 }, { productId: p1, qty: 5, price: 6 }] },
          { branch: "Konel", paymentMethod: "Mobile Agent", totalAmount: 28, cashierId, items: [{ productId: p2 || p0, qty: 1, price: 15 }, { productId: p3 || p1, qty: 1, price: 8 }, { productId: p4 || p0, qty: 1, price: 5 }] },
          { branch: "Sabiyan", paymentMethod: "Cash", totalAmount: 62, cashierId: cashierSabiyan?.id || cashierId, items: [{ productId: p0, qty: 4, price: 5 }, { productId: p3 || p1, qty: 2, price: 8 }, { productId: p1, qty: 4, price: 6 }] },
          { branch: "Sabiyan", paymentMethod: "Bank Transfer", totalAmount: 35, cashierId: cashierSabiyan?.id || cashierId, items: [{ productId: p4 || p0, qty: 2, price: 5 }, { productId: p2 || p1, qty: 1, price: 15 }, { productId: p0, qty: 1, price: 5 }] },
        ];

        for (const s of salesData) {
          const sale = await Sale.create({
            branch: s.branch,
            paymentMethod: s.paymentMethod,
            totalAmount: s.totalAmount,
            cashierId: s.cashierId,
          });
          for (const item of s.items) {
            await SaleItem.create({
              saleId: sale.id,
              productId: item.productId,
              quantity: item.qty,
              unitPrice: item.price,
              subtotal: item.qty * item.price,
            });
            // Decrement product_stock for consistency
            const stock = await ProductStock.findOne({ where: { productId: item.productId, branch: s.branch } });
            if (stock) {
              await stock.decrement("quantity", { by: item.qty });
            }
          }
        }
        console.log("Sales seeded (4 sample transactions).\n");
      }
    } else {
      console.log("Sales already exist, skipping.\n");
    }

    // --- EXPENSES ---
    try {
      const expCount = await Expense.count();
      if (expCount === 0 || FORCE) {
        if (FORCE && expCount > 0) {
          await Expense.destroy({ where: {} });
        }
        const today = new Date();
        const lastMonth = new Date(today);
        lastMonth.setMonth(lastMonth.getMonth() - 1);

        await Expense.bulkCreate([
          { category: "Rent", amount: 15000, date: lastMonth.toISOString().slice(0, 10), branch: "Konel", description: "Monthly rent Konel branch" },
          { category: "Rent", amount: 12000, date: lastMonth.toISOString().slice(0, 10), branch: "Sabiyan", description: "Monthly rent Sabiyan branch" },
          { category: "Utility", amount: 2500, date: lastMonth.toISOString().slice(0, 10), branch: "Konel", description: "Electricity and water" },
          { category: "Utility", amount: 1800, date: lastMonth.toISOString().slice(0, 10), branch: "Sabiyan", description: "Electricity and water" },
          { category: "Salary", amount: 8000, date: lastMonth.toISOString().slice(0, 10), branch: "Konel", description: "Staff salaries" },
          { category: "Salary", amount: 6500, date: lastMonth.toISOString().slice(0, 10), branch: "Sabiyan", description: "Staff salaries" },
          { category: "Misc", amount: 500, date: today.toISOString().slice(0, 10), branch: "Konel", description: "Office supplies" },
        ]);
        console.log("Expenses seeded (7 records).\n");
      } else {
        console.log("Expenses already exist, skipping.\n");
      }
    } catch (err) {
      if (err.original?.code === "ER_NO_SUCH_TABLE" || err.parent?.errno === 1146) {
        console.log("Expenses table not found (run phase5_expenses.sql). Skipping expenses.\n");
      } else {
        throw err;
      }
    }

    console.log("--- Seed complete ---");
    console.log("\nDemo login credentials (password: Demo@123):");
    console.log("  manager / accountant / cashier_konel / cashier_sabiyan / inventory_konel / inventory_sabiyan");
    process.exit(0);
  } catch (err) {
    console.error("Seed failed:", err);
    process.exit(1);
  }
}

seedData();
