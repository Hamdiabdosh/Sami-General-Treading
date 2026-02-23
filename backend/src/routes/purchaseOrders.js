import express from "express";
import sequelize from "../config/database.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import PurchaseOrderItem from "../models/PurchaseOrderItem.js";

// Define association here to avoid circular import (PurchaseOrder <-> PurchaseOrderItem)
PurchaseOrder.hasMany(PurchaseOrderItem, { foreignKey: "purchaseOrderId", as: "PurchaseOrderItems" });
import Product from "../models/Product.js";
import ProductStock from "../models/ProductStock.js";
import StockAdjustment from "../models/StockAdjustment.js";
import Supplier from "../models/Supplier.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";

const router = express.Router();
router.use(verifyToken);

/**
 * POST /api/purchase-orders
 * Create PO (draft) from suggested orders or manual entry
 * Body: { supplierId, branch, items: [{ productId, quantity, unitCost? }], notes? }
 */
router.post("/", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const { supplierId, branch, items, notes } = req.body;
    const userId = req.user?.id;
    if (!supplierId || !branch || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "Supplier, branch, and at least one item are required." });
    }
    if (!["Konel", "Sabiyan"].includes(branch)) {
      return res.status(400).json({ error: "Branch must be Konel or Sabiyan." });
    }
    if (req.userRole === "Inventory Staff" && req.user?.branch && branch !== req.user.branch) {
      return res.status(403).json({ error: "You can only create POs for your assigned branch." });
    }
    const supplier = await Supplier.findByPk(supplierId);
    if (!supplier) {
      return res.status(400).json({ error: "Supplier not found." });
    }
    const po = await PurchaseOrder.create({
      supplierId,
      branch,
      status: "draft",
      createdBy: userId,
      notes: notes?.trim() || null,
    });
    for (const it of items) {
      const pid = parseInt(it.productId, 10);
      const qty = parseInt(it.quantity, 10) || 0;
      const unitCost = parseFloat(it.unitCost) || 0;
      if (!pid || isNaN(pid) || qty < 1) continue;
      const product = await Product.findByPk(pid);
      if (!product) continue;
      await PurchaseOrderItem.create({
        purchaseOrderId: po.id,
        productId: pid,
        quantityOrdered: qty,
        quantityReceived: 0,
        unitCost: unitCost || parseFloat(product.costPrice) || 0,
      });
    }
    const created = await PurchaseOrder.findByPk(po.id, {
      include: [
        { model: Supplier, as: "Supplier", attributes: ["id", "name"] },
        { model: PurchaseOrderItem, as: "PurchaseOrderItems", include: [{ model: Product, as: "Product", attributes: ["id", "name", "costPrice"] }] },
      ],
    });
    res.status(201).json(created);
  } catch (err) {
    console.error("Create PO error:", err);
    res.status(500).json({ error: "Failed to create purchase order." });
  }
});

/**
 * GET /api/purchase-orders
 * List POs. Query: ?branch=&status=
 */
router.get("/", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const { branch, status } = req.query;
    const where = {};
    if (branch) where.branch = branch;
    if (status) where.status = status;
    if (req.userRole === "Inventory Staff" && req.user?.branch) {
      where.branch = req.user.branch;
    }
    // #region agent log
    fetch('http://127.0.0.1:7342/ingest/6c93732a-29e6-4e50-8c77-b40e7cfe7258',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'287e08'},body:JSON.stringify({sessionId:'287e08',location:'purchaseOrders.js:GET-list-entry',message:'GET list PO entry',data:{where,branch,status,userRole:req.userRole,userBranch:req.user?.branch},timestamp:Date.now(),hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    const pos = await PurchaseOrder.findAll({
      where,
      include: [
        { model: Supplier, as: "Supplier", attributes: ["id", "name"] },
        { model: PurchaseOrderItem, as: "PurchaseOrderItems", include: [{ model: Product, as: "Product", attributes: ["id", "name"] }] },
      ],
      order: [[sequelize.col("PurchaseOrder.created_at"), "DESC"]],
    });
    // #region agent log
    fetch('http://127.0.0.1:7342/ingest/6c93732a-29e6-4e50-8c77-b40e7cfe7258',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'287e08'},body:JSON.stringify({sessionId:'287e08',location:'purchaseOrders.js:GET-list-success',message:'GET list PO success',data:{count:pos?.length},timestamp:Date.now(),hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    res.json(pos);
  } catch (err) {
    // #region agent log
    fetch('http://127.0.0.1:7342/ingest/6c93732a-29e6-4e50-8c77-b40e7cfe7258',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'287e08'},body:JSON.stringify({sessionId:'287e08',location:'purchaseOrders.js:GET-list-catch',message:'GET list PO error',data:{errMessage:err?.message,errName:err?.name,errStack:err?.stack?.slice(0,500)},timestamp:Date.now(),hypothesisId:'A,B,C,D,E'})}).catch(()=>{});
    // #endregion
    console.error("List POs error:", err);
    res.status(500).json({ error: "Failed to fetch purchase orders." });
  }
});

/**
 * GET /api/purchase-orders/:id
 * Get PO with items
 */
router.get("/:id", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, {
      include: [
        { model: Supplier, as: "Supplier", attributes: ["id", "name", "phone", "email"] },
        { model: PurchaseOrderItem, as: "PurchaseOrderItems", include: [{ model: Product, as: "Product", attributes: ["id", "name", "sku", "costPrice"] }] },
      ],
    });
    if (!po) return res.status(404).json({ error: "Purchase order not found." });
    if (req.userRole === "Inventory Staff" && req.user?.branch && po.branch !== req.user.branch) {
      return res.status(403).json({ error: "Access denied." });
    }
    res.json(po);
  } catch (err) {
    console.error("Get PO error:", err);
    res.status(500).json({ error: "Failed to fetch purchase order." });
  }
});

/**
 * PUT /api/purchase-orders/:id
 * Update draft PO
 */
router.put("/:id", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { include: [{ model: PurchaseOrderItem, as: "PurchaseOrderItems" }] });
    if (!po) return res.status(404).json({ error: "Purchase order not found." });
    if (po.status !== "draft") {
      return res.status(400).json({ error: "Only draft POs can be updated." });
    }
    if (req.userRole === "Inventory Staff" && req.user?.branch && po.branch !== req.user.branch) {
      return res.status(403).json({ error: "Access denied." });
    }
    const { supplierId, branch, items, notes } = req.body;
    if (supplierId != null) {
      const supplier = await Supplier.findByPk(supplierId);
      if (!supplier) return res.status(400).json({ error: "Supplier not found." });
      po.supplierId = supplierId;
    }
    if (branch && ["Konel", "Sabiyan"].includes(branch)) po.branch = branch;
    if (notes !== undefined) po.notes = notes?.trim() || null;
    await po.save();
    if (Array.isArray(items)) {
      await PurchaseOrderItem.destroy({ where: { purchaseOrderId: po.id } });
      for (const it of items) {
        const pid = parseInt(it.productId, 10);
        const qty = parseInt(it.quantity, 10) || 0;
        const unitCost = parseFloat(it.unitCost) || 0;
        if (!pid || isNaN(pid) || qty < 1) continue;
        const product = await Product.findByPk(pid);
        if (!product) continue;
        await PurchaseOrderItem.create({
          purchaseOrderId: po.id,
          productId: pid,
          quantityOrdered: qty,
          quantityReceived: 0,
          unitCost: unitCost || parseFloat(product.costPrice) || 0,
        });
      }
    }
    const updated = await PurchaseOrder.findByPk(po.id, {
      include: [
        { model: Supplier, as: "Supplier", attributes: ["id", "name"] },
        { model: PurchaseOrderItem, as: "PurchaseOrderItems", include: [{ model: Product, as: "Product", attributes: ["id", "name", "costPrice"] }] },
      ],
    });
    res.json(updated);
  } catch (err) {
    console.error("Update PO error:", err);
    res.status(500).json({ error: "Failed to update purchase order." });
  }
});

/**
 * POST /api/purchase-orders/:id/receive
 * Mark as received; creates restock adjustments and updates product_stock
 */
router.post("/:id/receive", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, {
      include: [
        { model: PurchaseOrderItem, as: "PurchaseOrderItems", include: [{ model: Product, as: "Product" }] },
      ],
    });
    if (!po) return res.status(404).json({ error: "Purchase order not found." });
    if (po.status === "received") {
      return res.status(400).json({ error: "PO already received." });
    }
    if (po.status === "cancelled") {
      return res.status(400).json({ error: "Cannot receive a cancelled PO." });
    }
    if (req.userRole === "Inventory Staff" && req.user?.branch && po.branch !== req.user.branch) {
      return res.status(403).json({ error: "Access denied." });
    }
    const userId = req.user?.id;
    for (const item of po.PurchaseOrderItems || []) {
      const qty = item.quantityOrdered; // receive full quantity
      if (qty < 1) continue;
      const pid = item.productId;
      let stock = await ProductStock.findOne({ where: { productId: pid, branch: po.branch } });
      if (!stock) {
        stock = await ProductStock.create({ productId: pid, branch: po.branch, quantity: 0, lowThreshold: 0 });
      }
      const quantityAfter = stock.quantity + qty;
      await stock.update({ quantity: quantityAfter });
      await StockAdjustment.create({
        productId: pid,
        branch: po.branch,
        adjustmentType: "restock",
        quantityChange: qty,
        quantityBefore: stock.quantity,
        quantityAfter,
        reason: `PO #${po.id} received`,
        adjustedBy: userId,
      });
      await item.update({ quantityReceived: qty });
    }
    await po.update({ status: "received", receivedAt: new Date() });
    const updated = await PurchaseOrder.findByPk(po.id, {
      include: [
        { model: Supplier, as: "Supplier", attributes: ["id", "name"] },
        { model: PurchaseOrderItem, as: "PurchaseOrderItems", include: [{ model: Product, as: "Product", attributes: ["id", "name"] }] },
      ],
    });
    res.json(updated);
  } catch (err) {
    console.error("Receive PO error:", err);
    res.status(500).json({ error: "Failed to receive purchase order." });
  }
});

export default router;
