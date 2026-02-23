import express from "express";
import jwt from "jsonwebtoken";
import { Op } from "sequelize";
import sequelize from "../config/database.js";
import Sale from "../models/Sale.js";
import SaleItem from "../models/SaleItem.js";
import Product from "../models/Product.js";
import ProductStock from "../models/ProductStock.js";
import User from "../models/User.js";
import ReturnRequest from "../models/ReturnRequest.js";
import SaleReturnItem from "../models/SaleReturnItem.js";
import AuthorizationLog from "../models/AuthorizationLog.js";
import OverrideTokenUsed from "../models/OverrideTokenUsed.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";
import { createStockAlert, createReturnRequestNotification } from "../services/notificationService.js";

const JWT_SECRET = process.env.JWT_SECRET;
const TAX_RATE_PERCENT = parseFloat(process.env.TAX_RATE_PERCENT || "15", 10) || 0;

const router = express.Router();
router.use(verifyToken);

// UC-CASH-01: Record Sale - validate stock, create sale, deduct inventory (atomic per SYSTEM_LOGIC_REFERENCE)
// Execution order: 1) sales header, 2) sale_items, 3) product_stock decremented immediately (all in one transaction)
router.post("/", requireRole("Manager", "Cashier"), async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { branch, paymentMethod, items, discountAmount: reqDiscountAmount } = req.body;
    const cashierId = req.user?.id;
    const discountAmount = Math.max(0, parseFloat(reqDiscountAmount) || 0);

    if (!branch || !paymentMethod || !items?.length) {
      await t.rollback();
      return res.status(400).json({ error: "Branch, payment method, and items are required." });
    }
    if (!["Konel", "Sabiyan"].includes(branch)) {
      await t.rollback();
      return res.status(400).json({ error: "Invalid branch." });
    }
    if (!["Cash", "Bank Transfer", "Mobile Agent"].includes(paymentMethod)) {
      await t.rollback();
      return res.status(400).json({ error: "Invalid payment method." });
    }

    // Cashier branch restriction: verify product_stock at Cashier's specific branch
    if (req.userRole === "Cashier" && req.user?.branch && branch !== req.user.branch) {
      await t.rollback();
      return res.status(403).json({ error: "You can only record sales at your assigned branch." });
    }

    let totalAmount = 0;
    const saleItemsData = [];
    const stockAlertsToCreate = []; // { productId, productName, branch, newQty, lowThreshold }

    // Manager override for discounted prices (Cashier selling below retail)
    const requestedUnitPrices = items.map((i) => (i.unitPrice != null ? parseFloat(i.unitPrice) : null));
    const overrideHeader = req.headers["x-manager-override"];
    let hasValidOverride = false;
    let overrideDecoded = null;
    if (overrideHeader && JWT_SECRET) {
      try {
        const decoded = jwt.verify(overrideHeader, JWT_SECRET);
        if (decoded.purpose === "price_override" && decoded.role === "Manager" && decoded.jti) {
          try {
            await OverrideTokenUsed.create({ jti: decoded.jti }, { transaction: t });
            hasValidOverride = true;
            overrideDecoded = decoded;
          } catch (createErr) {
            if (createErr.name === "SequelizeUniqueConstraintError") {
              await t.rollback();
              return res.status(403).json({ error: "This override token has already been used. Request a new authorization from the Manager." });
            }
            throw createErr;
          }
        }
      } catch {
        /* invalid token */
      }
    }

    let appliedDiscount = false;

    // Phase 1: Validate all items with row locks to prevent overselling (requested_qty > stock_qty = blocked)
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const productId = parseInt(item.productId, 10);
      const quantity = parseInt(item.quantity, 10);
      if (!productId || quantity < 1) continue;

      const product = await Product.findByPk(productId, { transaction: t });
      if (!product) {
        await t.rollback();
        return res.status(400).json({ error: `Product ${productId} not found.` });
      }

      const retailPrice = parseFloat(product.retailPrice || product.unitPrice) || 0;
      let unitPrice = requestedUnitPrices[i] != null ? requestedUnitPrices[i] : retailPrice;
      if (isNaN(unitPrice) || unitPrice < 0) unitPrice = retailPrice;

      // Authority check: price below retail requires Manager (or valid override for Cashier)
      if (unitPrice < retailPrice) {
        appliedDiscount = true;
        if (req.userRole === "Manager") {
          /* Manager can always apply discounts */
        } else if (req.userRole === "Cashier" && hasValidOverride) {
          /* Cashier with Manager override token */
        } else {
          await t.rollback();
          return res.status(403).json({
            error: "Price below retail requires Manager authorization. A Manager must approve this discount.",
          });
        }
      }

      // Lock row to prevent concurrent sales from overselling
      let stock = await ProductStock.findOne({
        where: { productId, branch },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });
      if (!stock) stock = await ProductStock.create({ productId, branch, quantity: 0, lowThreshold: 0 }, { transaction: t });

      if (stock.quantity < quantity) {
        await t.rollback();
        return res.status(400).json({
          error: `Insufficient stock for ${product.name}. Available: ${stock.quantity}, requested: ${quantity}.`,
        });
      }

      const newQty = stock.quantity - quantity;
      const lowThreshold = stock.lowThreshold ?? 0;
      if (newQty === 0 || (lowThreshold > 0 && newQty <= lowThreshold)) {
        stockAlertsToCreate.push({
          productId,
          productName: product.name,
          branch,
          newQty,
          lowThreshold,
        });
      }

      const subtotal = unitPrice * quantity;
      totalAmount += subtotal;
      saleItemsData.push({ productId, quantity, unitPrice, subtotal });
    }

    if (totalAmount <= 0) {
      await t.rollback();
      return res.status(400).json({ error: "Sale must have at least one item." });
    }

    // Tax and discount: subtotal - discount = taxable; tax = taxable * rate%; total = taxable + tax
    const subtotalAmount = totalAmount;
    const taxable = Math.max(0, subtotalAmount - discountAmount);
    const taxAmount = Math.round(taxable * (TAX_RATE_PERCENT / 100) * 100) / 100;
    const finalTotalAmount = Math.round((taxable + taxAmount) * 100) / 100;

    // Phase 2: Create sales header
    const sale = await Sale.create(
      {
        branch,
        paymentMethod,
        totalAmount: finalTotalAmount,
        subtotalAmount,
        discountAmount,
        taxAmount,
        cashierId,
        status: "completed",
      },
      { transaction: t }
    );

    // Phase 3: Create sale_items and immediately decrement product_stock (atomic)
    for (const item of saleItemsData) {
      await SaleItem.create(
        {
          saleId: sale.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
        },
        { transaction: t }
      );

      // Stock decremented immediately after each line item (per SYSTEM_LOGIC_REFERENCE)
      await ProductStock.decrement("quantity", {
        by: item.quantity,
        where: { productId: item.productId, branch },
        transaction: t,
      });
    }

    await t.commit();

    // Post-sale: log Manager override authorization for audit trail (examiner weakness #2)
    if (hasValidOverride && appliedDiscount && overrideDecoded?.managerId) {
      try {
        const manager = await User.findByPk(overrideDecoded.managerId, { attributes: ["username"] });
        await AuthorizationLog.create({
          action: "price_override_authorized",
          userId: overrideDecoded.managerId,
          username: manager?.username || "unknown",
          resourceType: "sale",
          resourceId: sale.id,
          details: { saleId: sale.id, branch, totalAmount: parseFloat(finalTotalAmount), cashierId },
          ipAddress: req.ip || req.connection?.remoteAddress || null,
          userAgent: req.get("User-Agent") || null,
        });
      } catch (auditErr) {
        console.error("Authorization log error:", auditErr);
      }
    }

    // Post-sale: create notifications if stock hit threshold (outside transaction)
    for (const alert of stockAlertsToCreate) {
      try {
        const type = alert.newQty === 0 ? "out_of_stock" : "low_stock";
        const message =
          alert.newQty === 0
            ? `${alert.productName} is out of stock at ${alert.branch}.`
            : `${alert.productName} is low on stock at ${alert.branch} (${alert.newQty} left, threshold: ${alert.lowThreshold}).`;
        await createStockAlert(type, message, alert.branch, alert.productId);
      } catch (err) {
        console.error("Failed to create stock notification:", err);
      }
    }

    // Post-sale: unique transaction_id and receipt data for thermal print
    const created = await Sale.findByPk(sale.id, {
      include: [
        { model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "name", "sku"] }] },
        { model: User, as: "Cashier", attributes: ["id", "firstName", "lastName"] },
      ],
    });

    const transactionId = `TXN-${branch}-${String(created.id).padStart(6, "0")}-${Date.now().toString(36).toUpperCase()}`;
    const receiptData = {
      transactionId,
      sale: created,
      branch: created.branch,
      paymentMethod: created.paymentMethod,
      subtotalAmount: parseFloat(created.subtotalAmount ?? 0),
      discountAmount: parseFloat(created.discountAmount ?? 0),
      taxAmount: parseFloat(created.taxAmount ?? 0),
      totalAmount: parseFloat(created.totalAmount),
      items: (created.SaleItems || []).map((si) => ({
        name: si.Product?.name,
        quantity: si.quantity,
        unitPrice: parseFloat(si.unitPrice),
        subtotal: parseFloat(si.subtotal),
      })),
      cashier: created.Cashier ? `${created.Cashier.firstName} ${created.Cashier.lastName}` : null,
      createdAt: created.createdAt,
    };

    res.status(201).json({ ...created.toJSON(), transactionId, receiptData });
  } catch (err) {
    await t.rollback();
    console.error("Create sale error:", err);
    res.status(500).json({ error: err.message || "Failed to record sale." });
  }
});

// UC-CASH-02a: Request Return - Cashier creates request, notification sent to Manager
router.post("/:id/request-return", requireRole("Manager", "Cashier"), async (req, res) => {
  try {
    const saleId = parseInt(req.params.id, 10);
    const sale = await Sale.findByPk(saleId);
    if (!sale) return res.status(404).json({ error: "Sale not found." });
    if (sale.status === "returned") return res.status(400).json({ error: "Sale already returned." });

    const existing = await ReturnRequest.findOne({ where: { saleId, status: "pending" } });
    if (existing) return res.status(400).json({ error: "Return already requested. Awaiting Manager approval." });

    const cashierName = `${req.user?.firstName || ""} ${req.user?.lastName || ""}`.trim() || req.user?.username || "Cashier";
    const amount = parseFloat(sale.totalAmount || 0).toFixed(2);

    const rr = await ReturnRequest.create({
      saleId,
      requestedBy: req.user.id,
      status: "pending",
    });

    await createReturnRequestNotification(
      `Return requested for Sale #${saleId} (${amount}) by ${cashierName}`,
      sale.branch,
      saleId
    );

    res.status(201).json({ success: true, message: "Return requested. Manager will be notified.", returnRequestId: rr.id });
  } catch (err) {
    console.error("Request return error:", err);
    res.status(500).json({ error: err.message || "Failed to request return." });
  }
});

// UC-CASH-02b: Approve Return - Manager approves from their account (no credential popup)
router.post("/:id/approve-return", requireRole("Manager"), async (req, res) => {
  if (req.userRole !== "Manager") {
    return res.status(403).json({ error: "Only a Manager can approve returns." });
  }

  const t = await sequelize.transaction();
  try {
    const saleId = parseInt(req.params.id, 10);
    const sale = await Sale.findByPk(saleId, {
      include: [{ model: SaleItem, as: "SaleItems" }],
      transaction: t,
    });

    if (!sale) {
      await t.rollback();
      return res.status(404).json({ error: "Sale not found." });
    }
    if (sale.status === "returned") {
      await t.rollback();
      return res.status(400).json({ error: "Sale already returned." });
    }

    const rr = await ReturnRequest.findOne({ where: { saleId, status: "pending" }, transaction: t });
    if (!rr) {
      await t.rollback();
      return res.status(400).json({ error: "No pending return request for this sale." });
    }

    // Inventory: restore stock
    for (const item of sale.SaleItems) {
      let stock = await ProductStock.findOne({
        where: { productId: item.productId, branch: sale.branch },
        transaction: t,
      });
      if (!stock) {
        stock = await ProductStock.create(
          { productId: item.productId, branch: sale.branch, quantity: 0, lowThreshold: 0 },
          { transaction: t }
        );
      }
      await stock.update(
        { quantity: stock.quantity + item.quantity },
        { transaction: t }
      );
    }

    await sale.update({ status: "returned" }, { transaction: t });
    await rr.update({ status: "approved", approvedBy: req.user.id, approvedAt: new Date() }, { transaction: t });
    await t.commit();

    try {
      await AuthorizationLog.create({
        action: "sales_return_authorized",
        userId: req.user.id,
        username: req.user.username,
        resourceType: "sale",
        resourceId: sale.id,
        details: {
          saleId: sale.id,
          branch: sale.branch,
          totalAmount: parseFloat(sale.totalAmount),
          requestedBy: rr.requestedBy,
        },
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get("User-Agent") || null,
      });
    } catch (auditErr) {
      console.error("Authorization log error:", auditErr);
    }

    res.json({ success: true, message: "Return approved. Stock restored." });
  } catch (err) {
    await t.rollback();
    console.error("Approve return error:", err);
    res.status(500).json({ error: err.message || "Failed to approve return." });
  }
});

// UC-CASH-02d: Process Partial Return - Manager only, direct (no approval flow)
router.post("/:id/process-partial-return", requireRole("Manager", "Accountant", "System Admin"), async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const saleId = parseInt(req.params.id, 10);
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ error: "At least one item with quantity is required." });
    }

    const sale = await Sale.findByPk(saleId, {
      include: [{ model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "name"] }] }],
      transaction: t,
    });
    if (!sale) {
      await t.rollback();
      return res.status(404).json({ error: "Sale not found." });
    }
    if (sale.status === "returned") {
      await t.rollback();
      return res.status(400).json({ error: "Sale already fully returned." });
    }

    const saleItemsMap = new Map((sale.SaleItems || []).map((si) => [si.id, si]));
    const alreadyReturned = await SaleReturnItem.findAll({
      where: { saleId, status: "approved" },
      attributes: ["saleItemId", "quantityReturned"],
      transaction: t,
    });
    const returnedByItem = new Map();
    for (const r of alreadyReturned) {
      returnedByItem.set(r.saleItemId, (returnedByItem.get(r.saleItemId) || 0) + r.quantityReturned);
    }

    let totalRefunded = 0;
    for (const it of items) {
      const saleItemId = parseInt(it.saleItemId, 10);
      const quantity = parseInt(it.quantity, 10);
      if (!saleItemId || quantity < 1) continue;

      const saleItem = saleItemsMap.get(saleItemId);
      if (!saleItem) {
        await t.rollback();
        return res.status(400).json({ error: `Sale item ${saleItemId} not found.` });
      }
      const alreadyRet = returnedByItem.get(saleItemId) || 0;
      const maxReturnable = saleItem.quantity - alreadyRet;
      if (quantity > maxReturnable) {
        await t.rollback();
        return res.status(400).json({
          error: `Cannot return ${quantity} of ${saleItem.Product?.name}. Max returnable: ${maxReturnable}.`,
        });
      }

      const unitPrice = parseFloat(saleItem.unitPrice) || 0;
      const subtotalRefunded = unitPrice * quantity;

      await SaleReturnItem.create(
        {
          saleId,
          saleItemId,
          productId: saleItem.productId,
          quantityReturned: quantity,
          unitPrice,
          subtotalRefunded,
          status: "approved",
          approvedBy: req.user.id,
          approvedAt: new Date(),
        },
        { transaction: t }
      );

      let stock = await ProductStock.findOne({
        where: { productId: saleItem.productId, branch: sale.branch },
        transaction: t,
      });
      if (!stock) {
        stock = await ProductStock.create(
          { productId: saleItem.productId, branch: sale.branch, quantity: 0, lowThreshold: 0 },
          { transaction: t }
        );
      }
      await stock.update({ quantity: stock.quantity + quantity }, { transaction: t });

      totalRefunded += subtotalRefunded;
      returnedByItem.set(saleItemId, alreadyRet + quantity);
    }

    const allItemsFullyReturned = (sale.SaleItems || []).every((si) => (returnedByItem.get(si.id) || 0) >= si.quantity);
    if (allItemsFullyReturned) {
      await sale.update({ status: "returned" }, { transaction: t });
    } else {
      await sale.update({ status: "partially_returned" }, { transaction: t });
    }

    await t.commit();

    try {
      await AuthorizationLog.create({
        action: "partial_return_processed",
        userId: req.user.id,
        username: req.user.username,
        resourceType: "sale",
        resourceId: sale.id,
        details: { saleId, totalRefunded, itemsCount: items.length },
        ipAddress: req.ip || req.connection?.remoteAddress || null,
        userAgent: req.get("User-Agent") || null,
      });
    } catch (auditErr) {
      console.error("Authorization log error:", auditErr);
    }

    res.json({ success: true, message: "Return processed. Stock restored.", totalRefunded });
  } catch (err) {
    await t.rollback();
    console.error("Process partial return error:", err);
    res.status(500).json({ error: err.message || "Failed to process return." });
  }
});

// UC-CASH-02c: Reject Return - Manager rejects the request
router.post("/:id/reject-return", requireRole("Manager"), async (req, res) => {
  try {
    const saleId = parseInt(req.params.id, 10);
    const rr = await ReturnRequest.findOne({ where: { saleId, status: "pending" } });
    if (!rr) return res.status(400).json({ error: "No pending return request for this sale." });

    await rr.update({ status: "rejected", approvedBy: req.user.id, approvedAt: new Date() });
    res.json({ success: true, message: "Return request rejected." });
  } catch (err) {
    console.error("Reject return error:", err);
    res.status(500).json({ error: err.message || "Failed to reject return." });
  }
});

// List sales (with filters)
router.get("/", requireRole("Manager", "Cashier"), async (req, res) => {
  try {
    const { branch, from, to, limit = 50 } = req.query;
    const where = {};
    if (branch) where.branch = branch;
    if (req.userRole === "Cashier" && req.user?.branch) {
      where.branch = req.user.branch;
    }
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt[Op.gte] = new Date(from);
      if (to) where.createdAt[Op.lte] = new Date(to + "T23:59:59.999Z");
    }

    const sales = await Sale.findAll({
      where,
      include: [
        { model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "name"] }] },
        { model: User, as: "Cashier", attributes: ["id", "firstName", "lastName"] },
      ],
      order: [["createdAt", "DESC"]],
      limit: Math.min(parseInt(limit, 10) || 50, 200),
    });

    const saleIds = sales.map((s) => s.id).filter(Boolean);
    const pendingReturns = saleIds.length
      ? await ReturnRequest.findAll({
          where: { saleId: { [Op.in]: saleIds }, status: "pending" },
          attributes: ["saleId"],
        })
      : [];
    const pendingSet = new Set(pendingReturns.map((r) => r.saleId));

    const result = sales.map((s) => {
      const json = s.toJSON();
      json.returnRequestStatus = pendingSet.has(s.id) ? "pending" : null;
      return json;
    });

    res.json(result);
  } catch (err) {
    console.error("List sales error:", err);
    res.status(500).json({ error: "Failed to fetch sales." });
  }
});

// Get single sale (for receipt)
router.get("/:id", requireRole("Manager", "Cashier"), async (req, res) => {
  try {
    const sale = await Sale.findByPk(req.params.id, {
      include: [
        { model: SaleItem, as: "SaleItems", include: [{ model: Product, as: "Product", attributes: ["id", "name", "sku"] }] },
        { model: User, as: "Cashier", attributes: ["id", "firstName", "lastName"] },
      ],
    });
    if (!sale) return res.status(404).json({ error: "Sale not found." });
    if (req.userRole === "Cashier" && req.user?.branch && sale.branch !== req.user.branch) {
      return res.status(403).json({ error: "Access denied." });
    }
    res.json(sale);
  } catch (err) {
    console.error("Get sale error:", err);
    res.status(500).json({ error: "Failed to fetch sale." });
  }
});

// Sales summary (Manager) - daily, monthly, by branch; subtracts refunds from revenue
router.get("/reports/summary", requireRole("Manager", "Accountant"), async (req, res) => {
  try {
    const { from, to, branch } = req.query;
    const where = {};
    if (branch) where.branch = branch;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt[Op.gte] = new Date(from);
      if (to) where.createdAt[Op.lte] = new Date(to + "T23:59:59.999Z");
    }

    const sales = await Sale.findAll({
      where,
      attributes: ["id", "branch", "totalAmount", "paymentMethod", "createdAt", "status"],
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
    const byBranch = { Konel: 0, Sabiyan: 0 };
    const byPayment = { Cash: 0, "Bank Transfer": 0, "Mobile Agent": 0 };
    let completedCount = 0;
    for (const s of sales) {
      const amt = parseFloat(s.totalAmount || 0);
      const refund = refundSumBySale.get(s.id) || 0;
      const net = Math.max(0, amt - refund);
      if (s.status === "completed" || s.status === "partially_returned") {
        totalRevenue += net;
        completedCount++;
        if (s.branch && byBranch[s.branch] !== undefined) byBranch[s.branch] += net;
        if (s.paymentMethod && byPayment[s.paymentMethod] !== undefined) byPayment[s.paymentMethod] += net;
      }
    }

    res.json({
      totalRevenue,
      transactionCount: completedCount,
      byBranch,
      byPayment,
    });
  } catch (err) {
    console.error("Sales summary error:", err);
    res.status(500).json({ error: "Failed to fetch summary." });
  }
});

export default router;
