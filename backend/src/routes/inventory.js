import express from "express";
import { Op } from "sequelize";
import Product from "../models/Product.js";
import ProductStock from "../models/ProductStock.js";
import StockAdjustment from "../models/StockAdjustment.js";
import Sale from "../models/Sale.js";
import SaleItem from "../models/SaleItem.js";
import AdjustmentType from "../models/AdjustmentType.js";
import Category from "../models/Category.js";
import Supplier from "../models/Supplier.js";
import User from "../models/User.js";
import Role from "../models/Role.js";
import { QueryTypes } from "sequelize";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";
import { sanitizeReason } from "../utils/sanitize.js";

const router = express.Router();
router.use(verifyToken);

// GET /api/inventory/adjustment-types - List adjustment types (for dropdown)
router.get("/adjustment-types", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const types = await AdjustmentType.findAll({
      order: [["name", "ASC"]],
    });
    res.json(types.map((t) => ({ id: t.id, name: t.name, isPositive: t.isPositive, isReconciliation: t.isReconciliation })));
  } catch (err) {
    console.error("List adjustment types error:", err);
    res.status(500).json({ error: "Failed to fetch adjustment types." });
  }
});

// Recent activity (Inventory Staff: their branch; Manager: all)
router.get("/recent-activity", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const branchFilter = req.user?.role === "Inventory Staff" ? req.user?.branch : null;
    const where = {};
    if (branchFilter) where.branch = branchFilter;
    const adjustments = await StockAdjustment.findAll({
      where,
      include: [
        { model: Product, as: "Product", attributes: ["id", "name"] },
        { model: User, as: "User", attributes: ["id", "firstName", "lastName"], required: false },
      ],
      order: [["createdAt", "DESC"]],
      limit: 20,
    });
    const result = adjustments.map((a) => ({
      id: a.id,
      productName: a.Product?.name,
      branch: a.branch,
      type: a.adjustmentType,
      quantityChange: a.quantityChange,
      quantityAfter: a.quantityAfter,
      reason: a.reason,
      adjustedBy: a.User ? `${a.User.firstName} ${a.User.lastName}` : "System",
      createdAt: a.createdAt,
    }));
    res.json(result);
  } catch (err) {
    console.error("Recent activity error:", err);
    res.status(500).json({ error: "Failed to fetch recent activity." });
  }
});

// Audit trail (Manager only) - who changed what, when
// Query: ?branch=&from=&to=&userId= (adjustedBy)
router.get("/audit-trail", requireRole("Manager"), async (req, res) => {
  try {
    const { branch, from, to, userId, adjustedBy } = req.query;
    const where = {};
    if (branch) where.branch = branch;
    const userFilter = userId || adjustedBy;
    if (userFilter) where.adjustedBy = parseInt(userFilter, 10);
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt[Op.gte] = new Date(from);
      if (to) where.createdAt[Op.lte] = new Date(to + "T23:59:59.999Z");
    }
    const adjustments = await StockAdjustment.findAll({
      where,
      include: [
        { model: Product, as: "Product", attributes: ["id", "name"] },
        { model: User, as: "User", attributes: ["id", "firstName", "lastName"], include: [{ model: Role, as: "Role", attributes: ["name"] }], required: false },
      ],
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
    res.json(adjustments.map((a) => ({
      id: a.id,
      productName: a.Product?.name,
      branch: a.branch,
      type: a.adjustmentType,
      quantityChange: a.quantityChange,
      quantityAfter: a.quantityAfter,
      quantityBefore: a.quantityBefore,
      reason: a.reason,
      adjustedBy: a.User ? `${a.User.firstName} ${a.User.lastName}` : "System",
      adjustedById: a.adjustedBy,
      role: a.User?.Role?.name,
      createdAt: a.createdAt,
    })));
  } catch (err) {
    console.error("Audit trail error:", err);
    res.status(500).json({ error: "Failed to fetch audit trail." });
  }
});

// Global overview (Manager) - total stock value across branches
router.get("/overview", requireRole("Manager"), async (req, res) => {
  try {
    const { branch } = req.query;
    const stockWhere = branch ? { branch } : {};
    const stocks = await ProductStock.findAll({
      where: stockWhere,
      include: [{ model: Product, as: "Product", attributes: ["id", "name", "costPrice", "retailPrice"] }],
    });
    let totalCostValue = 0;
    let totalRetailValue = 0;
    const byBranch = { Konel: { cost: 0, retail: 0, items: 0 }, Sabiyan: { cost: 0, retail: 0, items: 0 } };
    for (const s of stocks) {
      const cost = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
      const retail = parseFloat(s.Product?.retailPrice || s.Product?.unitPrice) || 0;
      const qty = s.quantity || 0;
      totalCostValue += cost * qty;
      totalRetailValue += retail * qty;
      if (s.branch && byBranch[s.branch]) {
        byBranch[s.branch].cost += cost * qty;
        byBranch[s.branch].retail += retail * qty;
        byBranch[s.branch].items += qty;
      }
    }
    res.json({ totalCostValue, totalRetailValue, byBranch });
  } catch (err) {
    console.error("Overview error:", err);
    res.status(500).json({ error: "Failed to fetch overview." });
  }
});

// UC-INV-01: Receive Stock (Inventory Staff) - add stock to branch
router.post("/receive", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const { productId, branch, quantity, reason } = req.body;
    const userId = req.user?.id;
    const pid = parseInt(productId, 10);
    if (!pid || isNaN(pid) || !branch || quantity == null || quantity < 1) {
      return res.status(400).json({ error: "Product, branch, and positive quantity are required." });
    }
    if (!["Konel", "Sabiyan"].includes(branch)) {
      return res.status(400).json({ error: "Branch must be Konel or Sabiyan." });
    }
    if (req.userRole === "Inventory Staff" && req.user?.branch && branch !== req.user.branch) {
      return res.status(403).json({ error: "You can only update stock at your assigned branch." });
    }
    const product = await Product.findByPk(pid);
    if (!product) {
      return res.status(400).json({ error: "Product not found." });
    }
    let stock = await ProductStock.findOne({ where: { productId: pid, branch } });
    if (!stock) {
      stock = await ProductStock.create({ productId: pid, branch, quantity: 0, lowThreshold: 0 });
    }
    const qty = parseInt(quantity, 10);
    const quantityAfter = stock.quantity + qty;
    await stock.update({ quantity: quantityAfter });
    await StockAdjustment.create({
      productId: pid,
      branch,
      adjustmentType: "restock",
      quantityChange: qty,
      quantityBefore: stock.quantity,
      quantityAfter,
      reason: sanitizeReason(reason) || "Stock received",
      adjustedBy: userId || null,
    });
    res.json({ success: true, quantity: quantityAfter });
  } catch (err) {
    console.error("Receive stock error:", err);
    const msg = err.message || "Failed to record stock receipt.";
    res.status(500).json({ error: msg });
  }
});

// Stock adjustment: Damaged/Expired/Return to Supplier/Reconciliation (Inventory Staff)
router.post("/adjust", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const { productId, branch, adjustmentType, quantity, quantityChange, reason } = req.body;
    const userId = req.user?.id;
    const pid = parseInt(productId, 10);
    if (!pid || isNaN(pid) || !branch || !adjustmentType) {
      return res.status(400).json({ error: "Product, branch, and type are required." });
    }
    const adjType = await AdjustmentType.findOne({ where: { name: adjustmentType } });
    if (!adjType) {
      return res.status(400).json({ error: "Invalid adjustment type. Use GET /api/inventory/adjustment-types for valid types." });
    }
    if (req.userRole === "Inventory Staff" && req.user?.branch && branch !== req.user.branch) {
      return res.status(403).json({ error: "You can only update stock at your assigned branch." });
    }
    const product = await Product.findByPk(pid);
    if (!product) {
      return res.status(400).json({ error: "Product not found." });
    }
    let stock = await ProductStock.findOne({ where: { productId: pid, branch } });
    if (!stock) {
      stock = await ProductStock.create({ productId: pid, branch, quantity: 0, lowThreshold: 0 });
    }
    let delta;
    if (adjType.isReconciliation) {
      const change = parseInt(quantityChange, 10);
      if (isNaN(change) || change === 0) {
        return res.status(400).json({ error: "Reconciliation requires a non-zero quantityChange." });
      }
      delta = change;
      if (!reason?.trim()) {
        return res.status(400).json({ error: "Reason is required for reconciliation." });
      }
    } else {
      if (quantity == null || parseInt(quantity, 10) < 1) {
        return res.status(400).json({ error: "Quantity is required for this adjustment type." });
      }
      if (!reason?.trim()) {
        return res.status(400).json({ error: "Reason is required for this adjustment." });
      }
      const qty = Math.abs(parseInt(quantity, 10));
      delta = adjType.isPositive ? qty : -qty;
    }
    const quantityAfter = stock.quantity + delta;
    if (quantityAfter < 0) {
      return res.status(400).json({
        error: `Adjustment would result in negative stock. Current: ${stock.quantity}, change: ${delta}. Maximum allowed reduction: ${stock.quantity}.`,
      });
    }
    await stock.update({ quantity: quantityAfter });
    await StockAdjustment.create({
      productId: pid,
      branch,
      adjustmentType,
      quantityChange: delta,
      quantityBefore: stock.quantity,
      quantityAfter,
      reason: sanitizeReason(reason) || "Stock adjustment",
      adjustedBy: userId || null,
    });
    res.json({ success: true, quantity: quantityAfter });
  } catch (err) {
    console.error("Stock adjustment error:", err);
    res.status(500).json({ error: err.message || "Failed to record adjustment." });
  }
});

// Update low_threshold for a product at a branch (Manager)
router.put("/threshold/:productId/:branch", requireRole("Manager"), async (req, res) => {
  try {
    const { productId, branch } = req.params;
    const { lowThreshold } = req.body;
    if (!["Konel", "Sabiyan"].includes(branch)) {
      return res.status(400).json({ error: "Invalid branch." });
    }
    let stock = await ProductStock.findOne({ where: { productId, branch } });
    if (!stock) {
      stock = await ProductStock.create({
        productId,
        branch,
        quantity: 0,
        lowThreshold: parseInt(lowThreshold, 10) || 0,
      });
    } else {
      await stock.update({ lowThreshold: parseInt(lowThreshold, 10) || 0 });
    }
    res.json(stock);
  } catch (err) {
    console.error("Update threshold error:", err);
    res.status(500).json({ error: "Failed to update threshold." });
  }
});

// Low-stock alerts (Manager: all branches; Inventory Staff: their branch only)
// Extended with suggestedQuantity and estimatedCost
router.get("/low-stock", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    let branch = req.query.branch;
    if (req.userRole === "Inventory Staff" && req.user?.branch) {
      branch = req.user.branch;
    }
    const stockWhere = branch ? { branch } : {};
    const stocks = await ProductStock.findAll({
      where: stockWhere,
      include: [
        {
          model: Product,
          as: "Product",
          include: [
            { model: Category, as: "Category", attributes: ["name"] },
            { model: Supplier, as: "Supplier", attributes: ["id", "name", "leadTimeDays"], required: false },
          ],
        },
      ],
    });
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const salesByProductBranch = await getAvgDailySalesByProductBranch(thirtyDaysAgo, today);
    const result = stocks
      .filter((s) => s.lowThreshold > 0 && s.quantity <= s.lowThreshold)
      .map((s) => {
        const supplier = s.Product?.Supplier;
        const leadTimeDays = supplier?.leadTimeDays ?? 0;
        const avgDailySales = salesByProductBranch[`${s.productId}:${s.branch}`] ?? 0;
        const suggestedQty = Math.max(0, Math.ceil(avgDailySales * leadTimeDays) + s.lowThreshold - s.quantity);
        const costPrice = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
        const estimatedCost = suggestedQty * costPrice;
        let suggestedOrderByDate = null;
        if (leadTimeDays > 0) {
          const orderBy = new Date(today);
          orderBy.setDate(orderBy.getDate() + leadTimeDays);
          suggestedOrderByDate = orderBy.toISOString().split("T")[0];
        }
        return {
          productId: s.productId,
          productName: s.Product?.name,
          category: s.Product?.Category?.name,
          branch: s.branch,
          quantity: s.quantity,
          lowThreshold: s.lowThreshold,
          supplierName: supplier?.name ?? null,
          supplierId: supplier?.id ?? null,
          leadTimeDays: leadTimeDays || null,
          suggestedOrderByDate,
          suggestedQuantity: suggestedQty,
          estimatedCost,
        };
      });
    res.json(result);
  } catch (err) {
    console.error("Low-stock error:", err);
    res.status(500).json({ error: "Failed to fetch low-stock alerts." });
  }
});

// Suggested orders: low-stock items with suggested qty from sales + lead time
// GET /api/inventory/suggested-orders?branch=
router.get("/suggested-orders", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    let branch = req.query.branch;
    if (req.userRole === "Inventory Staff" && req.user?.branch) {
      branch = req.user.branch;
    }
    const stockWhere = branch ? { branch } : {};
    const stocks = await ProductStock.findAll({
      where: stockWhere,
      include: [
        {
          model: Product,
          as: "Product",
          include: [
            { model: Category, as: "Category", attributes: ["name"] },
            { model: Supplier, as: "Supplier", attributes: ["id", "name", "leadTimeDays"], required: false },
          ],
        },
      ],
    });
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const salesByProductBranch = await getAvgDailySalesByProductBranch(thirtyDaysAgo, today);
    const result = stocks
      .filter((s) => s.lowThreshold > 0 && s.quantity <= s.lowThreshold)
      .map((s) => {
        const supplier = s.Product?.Supplier;
        const leadTimeDays = supplier?.leadTimeDays ?? 0;
        const avgDailySales = salesByProductBranch[`${s.productId}:${s.branch}`] ?? 0;
        const suggestedQty = Math.max(0, Math.ceil(avgDailySales * leadTimeDays) + s.lowThreshold - s.quantity);
        const costPrice = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
        const estimatedCost = suggestedQty * costPrice;
        let orderByDate = null;
        if (leadTimeDays > 0) {
          const d = new Date(today);
          d.setDate(d.getDate() + leadTimeDays);
          orderByDate = d.toISOString().split("T")[0];
        }
        return {
          productId: s.productId,
          productName: s.Product?.name,
          category: s.Product?.Category?.name,
          branch: s.branch,
          quantity: s.quantity,
          lowThreshold: s.lowThreshold,
          supplierId: supplier?.id ?? null,
          supplierName: supplier?.name ?? null,
          leadTimeDays: leadTimeDays || null,
          avgDailySales,
          suggestedQuantity: suggestedQty,
          orderByDate,
          estimatedCost,
        };
      });
    res.json(result);
  } catch (err) {
    console.error("Suggested orders error:", err);
    res.status(500).json({ error: "Failed to fetch suggested orders." });
  }
});

async function getAvgDailySalesByProductBranch(fromDate, toDate) {
  const rows = await SaleItem.sequelize.query(
    `SELECT si.product_id, s.branch, SUM(si.quantity) as total
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     WHERE s.created_at >= :fromDate AND s.created_at <= :toDate AND s.status = 'completed'
     GROUP BY si.product_id, s.branch`,
    { replacements: { fromDate, toDate }, type: QueryTypes.SELECT }
  );
  const days = Math.max(1, (toDate - fromDate) / (24 * 60 * 60 * 1000));
  const map = {};
  for (const r of rows || []) {
    map[`${r.product_id}:${r.branch}`] = (parseFloat(r.total) || 0) / days;
  }
  return map;
}

export default router;
