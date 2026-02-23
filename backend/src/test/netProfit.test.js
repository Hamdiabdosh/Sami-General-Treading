import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { Op } from "sequelize";
import { loginAs, apiPost, apiGet } from "./helpers.js";
import { seedTestData } from "./setup.js";
import ProductStock from "../models/ProductStock.js";
import ExpenseCategory from "../models/ExpenseCategory.js";
import Sale from "../models/Sale.js";
import SaleItem from "../models/SaleItem.js";
import Expense from "../models/Expense.js";

describe("Test 4: Net Profit Truth Test", () => {
  let managerToken;
  let productId;

  beforeAll(async () => {
    const { netProfitProduct } = await seedTestData();
    productId = netProfitProduct.id;
    managerToken = await loginAs("test_manager", "Test@123");
  });

  beforeEach(async () => {
    let stock = await ProductStock.findOne({ where: { productId, branch: "Konel" } });
    if (stock) {
      await stock.update({ quantity: 10, lowThreshold: 1 });
    } else {
      await ProductStock.create({ productId, branch: "Konel", quantity: 10, lowThreshold: 1 });
    }
    const today = new Date().toISOString().slice(0, 10);
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(today);
    todayEnd.setHours(23, 59, 59, 999);
    const salesToDelete = await Sale.findAll({
      where: { branch: "Konel", createdAt: { [Op.between]: [todayStart, todayEnd] } },
      attributes: ["id"],
    });
    const ids = salesToDelete.map((s) => s.id);
    if (ids.length > 0) {
      await SaleItem.destroy({ where: { saleId: ids } });
      await Sale.destroy({ where: { id: ids } });
    }
    await Expense.destroy({
      where: { branch: "Konel", date: today },
    });
  });

  it("calculates Revenue $150, COGS $100, Gross $50, Expenses $20, Net $30", async () => {
    const today = new Date().toISOString().slice(0, 10);

    const saleRes = await apiPost("/sales", managerToken, {
      branch: "Konel",
      paymentMethod: "Cash",
      items: [{ productId, quantity: 1 }],
    });
    expect(saleRes.status).toBe(201);

    const utilityCat = await ExpenseCategory.findOne({ where: { name: "Utility" } });
    expect(utilityCat).toBeTruthy();

    const expenseRes = await apiPost("/expenses", managerToken, {
      categoryId: utilityCat.id,
      amount: 20,
      date: today,
      branch: "Konel",
      description: "Electricity",
    });
    expect(expenseRes.status).toBe(201);

    const reportRes = await apiGet(
      `/reports/profit-loss?from=${today}&to=${today}&branch=Konel`,
      managerToken
    );
    expect(reportRes.status).toBe(200);

    const { totalRevenue, totalCostOfGoodsSold, grossProfit, totalOperatingExpenses, netProfit } =
      reportRes.body;

    expect(totalRevenue).toBe(150);
    expect(totalCostOfGoodsSold).toBe(100);
    expect(grossProfit).toBe(50);
    expect(totalOperatingExpenses).toBe(20);
    expect(netProfit).toBe(30);
  });
});
