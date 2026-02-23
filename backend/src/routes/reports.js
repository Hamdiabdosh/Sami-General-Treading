import express from "express";
import { Op } from "sequelize";
import sequelize from "../config/database.js";
import Sale from "../models/Sale.js";
import SaleItem from "../models/SaleItem.js";
import SaleReturnItem from "../models/SaleReturnItem.js";
import Product from "../models/Product.js";
import ProductStock from "../models/ProductStock.js";
import Expense from "../models/Expense.js";
import InventorySnapshot from "../models/InventorySnapshot.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";

const router = express.Router();
router.use(verifyToken);
router.use(requireRole("Manager", "Accountant"));

// GET /api/reports/profit-loss - Net Profit calculation
router.get("/profit-loss", async (req, res) => {
  try {
    const { from, to, branch } = req.query;

    const saleWhere = { status: { [Op.in]: ["completed", "partially_returned"] } };
    if (branch) saleWhere.branch = branch;
    if (from || to) {
      saleWhere.createdAt = {};
      if (from) saleWhere.createdAt[Op.gte] = new Date(from);
      if (to) saleWhere.createdAt[Op.lte] = new Date(to + "T23:59:59.999Z");
    }

    const expenseWhere = {};
    if (branch) expenseWhere.branch = branch;
    if (from || to) {
      expenseWhere.date = {};
      if (from) expenseWhere.date[Op.gte] = from;
      if (to) expenseWhere.date[Op.lte] = to;
    }

    // Total Sales (Revenue) - subtract refunds per examiner weakness #3
    const sales = await Sale.findAll({
      where: saleWhere,
      include: [{ model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "costPrice"] }] }],
    });

    const saleIds = sales.map((s) => s.id).filter(Boolean);
    const refundsBySale = saleIds.length
      ? await SaleReturnItem.findAll({
          where: { saleId: { [Op.in]: saleIds }, status: "approved" },
          attributes: ["saleId", "subtotalRefunded"],
        })
      : [];
    const refundSumBySale = new Map();
    for (const r of refundsBySale) {
      const amt = parseFloat(r.subtotalRefunded || 0);
      refundSumBySale.set(r.saleId, (refundSumBySale.get(r.saleId) || 0) + amt);
    }

    let totalRevenue = 0;
    let totalCostOfGoodsSold = 0;

    for (const sale of sales) {
      const amt = parseFloat(sale.totalAmount) || 0;
      const refund = refundSumBySale.get(sale.id) || 0;
      totalRevenue += Math.max(0, amt - refund);
      for (const item of sale.SaleItems || []) {
        const qty = item.quantity || 0;
        const cost = parseFloat(item.Product?.costPrice) || 0;
        totalCostOfGoodsSold += cost * qty;
      }
    }

    // Total Operating Expenses
    const expenses = await Expense.findAll({ where: expenseWhere });
    let totalOperatingExpenses = 0;
    for (const e of expenses) {
      totalOperatingExpenses += parseFloat(e.amount) || 0;
    }

    const grossProfit = totalRevenue - totalCostOfGoodsSold;
    const netProfit = grossProfit - totalOperatingExpenses;

    res.json({
      totalRevenue,
      totalCostOfGoodsSold,
      totalOperatingExpenses,
      grossProfit,
      netProfit,
    });
  } catch (err) {
    console.error("Profit-loss error:", err);
    res.status(500).json({ error: "Failed to calculate profit-loss." });
  }
});

// GET /api/reports/inventory-valuation - Total asset value (quantity * cost_price)
router.get("/inventory-valuation", async (req, res) => {
  try {
    const { branch } = req.query;
    const stockWhere = branch ? { branch } : {};
    const stocks = await ProductStock.findAll({
      where: stockWhere,
      include: [{ model: Product, as: "Product", attributes: ["id", "name", "costPrice"] }],
    });
    let totalValue = 0;
    const byBranch = { Konel: 0, Sabiyan: 0 };
    for (const s of stocks) {
      const cost = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
      const value = cost * (s.quantity || 0);
      totalValue += value;
      if (s.branch && byBranch[s.branch] !== undefined) {
        byBranch[s.branch] += value;
      }
    }
    res.json({
      totalValue,
      byBranch: { Konel: byBranch.Konel, Sabiyan: byBranch.Sabiyan },
    });
  } catch (err) {
    console.error("Inventory valuation error:", err);
    res.status(500).json({ error: "Failed to calculate inventory valuation." });
  }
});

// GET /api/reports/trends/revenue - Revenue by month (time series)
router.get("/trends/revenue", async (req, res) => {
  try {
    const months = parseInt(req.query.months, 10) || 12;
    const branch = req.query.branch;
    const to = new Date();
    const from = new Date();
    from.setMonth(from.getMonth() - months);

    const replacements = [from.toISOString(), to.toISOString()];
    const branchClause = branch ? " AND branch = ?" : "";
    if (branch) replacements.push(branch);

    const [rows] = await sequelize.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month,
              SUM(total_amount) AS revenue,
              COUNT(*) AS transactionCount
       FROM sales
       WHERE status IN ('completed', 'partially_returned')
         AND created_at >= ?
         AND created_at <= ?${branchClause}
       GROUP BY month
       ORDER BY month`,
      { replacements }
    );

    const result = rows.map((r) => ({
      month: r.month,
      revenue: parseFloat(r.revenue) || 0,
      transactionCount: parseInt(r.transactionCount, 10) || 0,
    }));
    res.json(result);
  } catch (err) {
    console.error("Revenue trends error:", err);
    res.status(500).json({ error: "Failed to fetch revenue trends." });
  }
});

// GET /api/reports/trends/expenses - Expenses by month (time series)
router.get("/trends/expenses", async (req, res) => {
  try {
    const months = parseInt(req.query.months, 10) || 12;
    const branch = req.query.branch;
    const to = new Date();
    const from = new Date();
    from.setMonth(from.getMonth() - months);
    const fromStr = from.toISOString().slice(0, 10);
    const toStr = to.toISOString().slice(0, 10);

    const replacements = [fromStr, toStr];
    const branchClause = branch ? " AND branch = ?" : "";
    if (branch) replacements.push(branch);

    const [rows] = await sequelize.query(
      `SELECT DATE_FORMAT(e.date, '%Y-%m') AS month,
              SUM(e.amount) AS totalAmount,
              ec.name AS categoryName
       FROM expenses e
       JOIN expense_categories ec ON ec.id = e.category_id
       WHERE e.date >= ? AND e.date <= ?${branchClause}
       GROUP BY month, ec.id, ec.name
       ORDER BY month`,
      { replacements }
    );

    const byMonth = {};
    for (const r of rows) {
      const m = r.month;
      const amt = parseFloat(r.totalAmount) || 0;
      if (!byMonth[m]) {
        byMonth[m] = { month: m, totalAmount: 0, byCategory: {} };
      }
      byMonth[m].totalAmount += amt;
      byMonth[m].byCategory[r.categoryName] = (byMonth[m].byCategory[r.categoryName] || 0) + amt;
    }
    const result = Object.values(byMonth)
      .map((m) => ({ month: m.month, totalAmount: m.totalAmount, byCategory: m.byCategory }))
      .sort((a, b) => a.month.localeCompare(b.month));
    res.json(result);
  } catch (err) {
    console.error("Expense trends error:", err);
    res.status(500).json({ error: "Failed to fetch expense trends." });
  }
});

// GET /api/reports/trends/inventory-value - Inventory value by month (from snapshots)
router.get("/trends/inventory-value", async (req, res) => {
  try {
    const months = parseInt(req.query.months, 10) || 12;
    const to = new Date();
    const from = new Date();
    from.setMonth(from.getMonth() - months);
    const fromStr = from.toISOString().slice(0, 10);
    const toStr = to.toISOString().slice(0, 10);

    const [rows] = await sequelize.query(
      `SELECT DATE_FORMAT(i.snapshot_date, '%Y-%m') AS month,
              SUM(i.total_value) AS totalValue,
              SUM(CASE WHEN i.branch = 'Konel' THEN i.total_value ELSE 0 END) AS Konel,
              SUM(CASE WHEN i.branch = 'Sabiyan' THEN i.total_value ELSE 0 END) AS Sabiyan
       FROM inventory_snapshots i
       INNER JOIN (
         SELECT DATE_FORMAT(snapshot_date, '%Y-%m') AS m, MAX(snapshot_date) AS last_date
         FROM inventory_snapshots
         WHERE snapshot_date >= ? AND snapshot_date <= ?
         GROUP BY m
       ) last ON last.m = DATE_FORMAT(i.snapshot_date, '%Y-%m') AND last.last_date = i.snapshot_date
       WHERE i.snapshot_date >= ? AND i.snapshot_date <= ?
       GROUP BY month
       ORDER BY month`,
      { replacements: [fromStr, toStr, fromStr, toStr] }
    );

    const result = rows.map((r) => ({
      month: r.month,
      totalValue: parseFloat(r.totalValue) || 0,
      byBranch: {
        Konel: parseFloat(r.Konel) || 0,
        Sabiyan: parseFloat(r.Sabiyan) || 0,
      },
    }));
    res.json(result);
  } catch (err) {
    console.error("Inventory value trends error:", err);
    res.status(500).json({ error: "Failed to fetch inventory value trends." });
  }
});

// GET /api/reports/inventory-turnover - Turnover ratio, days of inventory
router.get("/inventory-turnover", async (req, res) => {
  try {
    const { from, to, branch } = req.query;
    const toDate = to ? new Date(to + "T23:59:59.999Z") : new Date();
    const fromDate = from ? new Date(from) : (() => {
      const d = new Date();
      d.setMonth(d.getMonth() - 1);
      return d;
    })();
    const fromStr = fromDate.toISOString().slice(0, 10);
    const toStr = toDate.toISOString().slice(0, 10);
    const periodDays = Math.ceil((toDate - fromDate) / (24 * 60 * 60 * 1000)) || 1;

    const saleWhere = { status: { [Op.in]: ["completed", "partially_returned"] } };
    if (branch) saleWhere.branch = branch;
    saleWhere.createdAt = { [Op.gte]: fromDate, [Op.lte]: toDate };

    const sales = await Sale.findAll({
      where: saleWhere,
      include: [{ model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "costPrice"] }] }],
    });
    let cogs = 0;
    for (const sale of sales) {
      for (const item of sale.SaleItems || []) {
        const qty = item.quantity || 0;
        const cost = parseFloat(item.Product?.costPrice) || 0;
        cogs += cost * qty;
      }
    }

    const snapshotWhere = { snapshotDate: { [Op.between]: [fromStr, toStr] } };
    if (branch) snapshotWhere.branch = branch;
    const snapshots = await InventorySnapshot.findAll({ where: snapshotWhere, order: [["snapshotDate", "ASC"]] });

    let inventoryAtStart = null;
    let inventoryAtEnd = null;
    const byDate = {};
    for (const s of snapshots) {
      const d = s.snapshotDate;
      if (!byDate[d]) byDate[d] = 0;
      byDate[d] += parseFloat(s.totalValue) || 0;
    }
    const dates = Object.keys(byDate).sort();
    if (dates.length > 0) {
      inventoryAtStart = byDate[dates[0]];
      inventoryAtEnd = byDate[dates[dates.length - 1]];
    }

    if (inventoryAtStart == null || inventoryAtEnd == null) {
      const stockWhere = branch ? { branch } : {};
      const stocks = await ProductStock.findAll({
        where: stockWhere,
        include: [{ model: Product, as: "Product", attributes: ["id", "costPrice", "unitPrice"] }],
      });
      let currentValue = 0;
      for (const s of stocks) {
        const cost = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
        currentValue += cost * (s.quantity || 0);
      }
      inventoryAtStart = inventoryAtStart ?? currentValue;
      inventoryAtEnd = inventoryAtEnd ?? currentValue;
    }

    const averageInventoryValue = (inventoryAtStart + inventoryAtEnd) / 2;
    const turnoverRatio = averageInventoryValue > 0 ? cogs / averageInventoryValue : 0;
    const daysOfInventory = turnoverRatio > 0 ? periodDays / turnoverRatio : null;

    res.json({
      cogs,
      averageInventoryValue,
      turnoverRatio,
      daysOfInventory,
      inventoryAtStart,
      inventoryAtEnd,
    });
  } catch (err) {
    console.error("Inventory turnover error:", err);
    res.status(500).json({ error: "Failed to calculate inventory turnover." });
  }
});

// GET /api/reports/reconciliation - Match sales, expenses, inventory for consistency
router.get("/reconciliation", async (req, res) => {
  try {
    const { from, to, branch } = req.query;
    const toDate = to ? new Date(to + "T23:59:59.999Z") : new Date();
    const fromDate = from ? new Date(from) : (() => {
      const d = new Date();
      d.setDate(1);
      return d;
    })();
    const fromStr = fromDate.toISOString().slice(0, 10);
    const toStr = toDate.toISOString().slice(0, 10);

    const saleWhere = { status: { [Op.in]: ["completed", "partially_returned"] }, createdAt: { [Op.gte]: fromDate, [Op.lte]: toDate } };
    if (branch) saleWhere.branch = branch;

    const sales = await Sale.findAll({
      where: saleWhere,
      include: [{ model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "costPrice"] }] }],
    });

    const reconSaleIds = sales.map((s) => s.id).filter(Boolean);
    const reconRefunds = reconSaleIds.length
      ? await SaleReturnItem.findAll({
          where: { saleId: { [Op.in]: reconSaleIds }, status: "approved" },
          attributes: ["saleId", "subtotalRefunded"],
        })
      : [];
    const reconRefundBySale = new Map();
    for (const r of reconRefunds) {
      const amt = parseFloat(r.subtotalRefunded || 0);
      reconRefundBySale.set(r.saleId, (reconRefundBySale.get(r.saleId) || 0) + amt);
    }

    let totalRevenue = 0;
    let totalCostOfGoodsSold = 0;
    let transactionCount = 0;
    for (const sale of sales) {
      const amt = parseFloat(sale.totalAmount) || 0;
      const refund = reconRefundBySale.get(sale.id) || 0;
      totalRevenue += Math.max(0, amt - refund);
      transactionCount += 1;
      for (const item of sale.SaleItems || []) {
        const qty = item.quantity || 0;
        const cost = parseFloat(item.Product?.costPrice) || 0;
        totalCostOfGoodsSold += cost * qty;
      }
    }

    const expenseWhere = { date: { [Op.gte]: fromStr, [Op.lte]: toStr } };
    if (branch) expenseWhere.branch = branch;
    const expenses = await Expense.findAll({ where: expenseWhere });
    let totalExpenses = 0;
    for (const e of expenses) {
      totalExpenses += parseFloat(e.amount) || 0;
    }

    const stockWhere = branch ? { branch } : {};
    const stocks = await ProductStock.findAll({
      where: stockWhere,
      include: [{ model: Product, as: "Product", attributes: ["id", "costPrice", "unitPrice"] }],
    });
    let inventoryValue = 0;
    const inventoryByBranch = { Konel: 0, Sabiyan: 0 };
    for (const s of stocks) {
      const cost = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
      const value = cost * (s.quantity || 0);
      inventoryValue += value;
      if (inventoryByBranch[s.branch] !== undefined) inventoryByBranch[s.branch] += value;
    }

    const grossProfit = totalRevenue - totalCostOfGoodsSold;
    const netProfit = grossProfit - totalExpenses;

    res.json({
      period: { from: fromStr, to: toStr },
      salesTotal: totalRevenue,
      cogs: totalCostOfGoodsSold,
      expenses: totalExpenses,
      inventoryValue,
      inventoryByBranch: { Konel: inventoryByBranch.Konel, Sabiyan: inventoryByBranch.Sabiyan },
      grossProfit,
      netProfit,
      transactionCount,
    });
  } catch (err) {
    console.error("Reconciliation error:", err);
    res.status(500).json({ error: "Failed to generate reconciliation report." });
  }
});

// GET /api/reports/branch-comparison - Konel vs Sabiyan side-by-side
router.get("/branch-comparison", async (req, res) => {
  try {
    const { from, to } = req.query;
    const toDate = to ? new Date(to + "T23:59:59.999Z") : new Date();
    const fromDate = from ? new Date(from) : (() => {
      const d = new Date();
      d.setDate(1);
      return d;
    })();

    const saleWhere = { status: { [Op.in]: ["completed", "partially_returned"] }, createdAt: { [Op.gte]: fromDate, [Op.lte]: toDate } };
    const sales = await Sale.findAll({
      where: saleWhere,
      attributes: ["id", "branch", "totalAmount", "createdAt"],
      include: [{ model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "costPrice"] }] }],
    });

    const branchSaleIds = sales.map((s) => s.id).filter(Boolean);
    const branchRefunds = branchSaleIds.length
      ? await SaleReturnItem.findAll({
          where: { saleId: { [Op.in]: branchSaleIds }, status: "approved" },
          attributes: ["saleId", "subtotalRefunded"],
        })
      : [];
    const branchRefundBySale = new Map();
    for (const r of branchRefunds) {
      const amt = parseFloat(r.subtotalRefunded || 0);
      branchRefundBySale.set(r.saleId, (branchRefundBySale.get(r.saleId) || 0) + amt);
    }

    const expenseWhere = { date: { [Op.gte]: fromDate.toISOString().slice(0, 10), [Op.lte]: toDate.toISOString().slice(0, 10) } };
    const expenses = await Expense.findAll({ where: expenseWhere });

    const branches = { Konel: { revenue: 0, cogs: 0, transactionCount: 0, expenses: 0 }, Sabiyan: { revenue: 0, cogs: 0, transactionCount: 0, expenses: 0 } };
    for (const sale of sales) {
      const br = sale.branch;
      if (!branches[br]) continue;
      const amt = parseFloat(sale.totalAmount) || 0;
      const refund = branchRefundBySale.get(sale.id) || 0;
      branches[br].revenue += Math.max(0, amt - refund);
      branches[br].transactionCount += 1;
      for (const item of sale.SaleItems || []) {
        const cost = parseFloat(item.Product?.costPrice) || 0;
        branches[br].cogs += cost * (item.quantity || 0);
      }
    }
    for (const e of expenses) {
      const br = e.branch;
      if (branches[br]) branches[br].expenses += parseFloat(e.amount) || 0;
    }

    const stockWhere = {};
    const stocks = await ProductStock.findAll({
      where: stockWhere,
      include: [{ model: Product, as: "Product", attributes: ["id", "costPrice", "unitPrice"] }],
    });
    const inventoryByBranch = { Konel: 0, Sabiyan: 0 };
    for (const s of stocks) {
      const cost = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
      const value = cost * (s.quantity || 0);
      if (inventoryByBranch[s.branch] !== undefined) inventoryByBranch[s.branch] += value;
    }

    for (const br of ["Konel", "Sabiyan"]) {
      const b = branches[br];
      b.grossProfit = b.revenue - b.cogs;
      b.grossMarginPercent = b.revenue > 0 ? (b.grossProfit / b.revenue) * 100 : 0;
      b.netProfit = b.grossProfit - b.expenses;
      b.inventoryValue = inventoryByBranch[br] || 0;
    }

    let totalRevenue = 0;
    let totalNetProfit = 0;
    for (const br of ["Konel", "Sabiyan"]) {
      totalRevenue += branches[br].revenue;
      totalNetProfit += branches[br].netProfit;
    }

    res.json({
      period: { from: fromDate.toISOString().slice(0, 10), to: toDate.toISOString().slice(0, 10) },
      branches,
      summary: { totalRevenue, totalNetProfit },
    });
  } catch (err) {
    console.error("Branch comparison error:", err);
    res.status(500).json({ error: "Failed to fetch branch comparison." });
  }
});

export default router;
