import { beforeAll } from "vitest";
import bcrypt from "bcrypt";
import sequelize from "../config/database.js";
import User from "../models/User.js";
import Role from "../models/Role.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import ProductStock from "../models/ProductStock.js";
import StockAdjustment from "../models/StockAdjustment.js";
import AdjustmentType from "../models/AdjustmentType.js";
import ExpenseCategory from "../models/ExpenseCategory.js";

const SALT_ROUNDS = 10;
const DEFAULT_PASSWORD = "Test@123";

export async function seedTestData() {
  await sequelize.authenticate();

  const roles = await Role.findAll();
  const roleMap = {};
  roles.forEach((r) => (roleMap[r.name] = r.id));

  if (!roleMap["Manager"] || !roleMap["Inventory Staff"] || !roleMap["Cashier"] || !roleMap["Accountant"]) {
    throw new Error("Roles not found. Run npm run test:setup first.");
  }

  const hash = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

  const usersToCreate = [
    { username: "test_manager", email: "manager@test.com", firstName: "Test", lastName: "Manager", roleId: roleMap["Manager"], branch: "Konel" },
    { username: "test_inv_sabiyan", email: "inv.sabiyan@test.com", firstName: "Inventory", lastName: "Sabiyan", roleId: roleMap["Inventory Staff"], branch: "Sabiyan" },
    { username: "test_inv_konel", email: "inv.konel@test.com", firstName: "Inventory", lastName: "Konel", roleId: roleMap["Inventory Staff"], branch: "Konel" },
    { username: "test_cashier", email: "cashier@test.com", firstName: "Test", lastName: "Cashier", roleId: roleMap["Cashier"], branch: "Konel" },
    { username: "test_abdul", email: "abdul@test.com", firstName: "Abdul", lastName: "Staff", roleId: roleMap["Inventory Staff"], branch: "Konel" },
  ];

  for (const u of usersToCreate) {
    try {
      const [user] = await User.findOrCreate({
        where: { username: u.username },
        defaults: { ...u, passwordHash: hash },
      });
      await user.update({ passwordHash: hash, ...u });
    } catch (err) {
      if (err.name !== "SequelizeUniqueConstraintError") throw err;
    }
  }

  let category = await Category.findOne({ where: { name: "TestCategory" } });
  if (!category) {
    category = await Category.create({ name: "TestCategory", description: "For tests" });
  }

  const [cementProduct] = await Product.findOrCreate({
    where: { sku: "TEST-CEMENT" },
    defaults: {
      name: "Cement",
      categoryId: category.id,
      costPrice: 100,
      retailPrice: 150,
      wholesalePrice: 120,
    },
  });

  const [netProfitProduct] = await Product.findOrCreate({
    where: { sku: "TEST-NETPROFIT" },
    defaults: {
      name: "Net Profit Test Product",
      categoryId: category.id,
      costPrice: 100,
      retailPrice: 150,
      wholesalePrice: 120,
    },
  });

  const [atomicProduct] = await Product.findOrCreate({
    where: { sku: "TEST-ATOMIC" },
    defaults: {
      name: "Atomic Test Product",
      categoryId: category.id,
      costPrice: 10,
      retailPrice: 20,
      wholesalePrice: 15,
    },
  });

  const expenseCat = await ExpenseCategory.findOne({ where: { name: "Utility" } });
  if (!expenseCat) {
    await ExpenseCategory.create({ name: "Utility", isSystem: true, sortOrder: 2 });
  }

  return {
    cementProduct,
    netProfitProduct,
    atomicProduct,
    category,
    roleMap,
  };
}

beforeAll(async () => {
  try {
    await seedTestData();
  } catch (err) {
    console.error("Test setup failed. Run: npm run test:setup");
    throw err;
  }
});
