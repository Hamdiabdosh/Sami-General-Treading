import express from "express";
import Supplier from "../models/Supplier.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";

const router = express.Router();
router.use(verifyToken);
router.use(requireRole("Manager"));

// GET /api/suppliers - List all suppliers
router.get("/", async (req, res) => {
  try {
    const suppliers = await Supplier.findAll({ order: [["name", "ASC"]] });
    res.json(suppliers);
  } catch (err) {
    console.error("List suppliers error:", err);
    res.status(500).json({ error: "Failed to fetch suppliers." });
  }
});

// POST /api/suppliers - Create supplier (Manager)
router.post("/", async (req, res) => {
  try {
    const { name, phone, email, address, leadTimeDays } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: "Supplier name is required." });
    }
    const supplier = await Supplier.create({
      name: name.trim(),
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      address: address?.trim() || null,
      leadTimeDays: leadTimeDays != null ? parseInt(leadTimeDays, 10) : null,
    });
    res.status(201).json(supplier);
  } catch (err) {
    console.error("Create supplier error:", err);
    res.status(500).json({ error: "Failed to create supplier." });
  }
});

// PUT /api/suppliers/:id - Update supplier
router.put("/:id", async (req, res) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: "Supplier not found." });
    const { name, phone, email, address, leadTimeDays } = req.body;
    await supplier.update({
      name: name?.trim() ?? supplier.name,
      phone: phone !== undefined ? (phone?.trim() || null) : supplier.phone,
      email: email !== undefined ? (email?.trim() || null) : supplier.email,
      address: address !== undefined ? (address?.trim() || null) : supplier.address,
      leadTimeDays: leadTimeDays !== undefined ? (leadTimeDays != null ? parseInt(leadTimeDays, 10) : null) : supplier.leadTimeDays,
    });
    res.json(supplier);
  } catch (err) {
    console.error("Update supplier error:", err);
    res.status(500).json({ error: "Failed to update supplier." });
  }
});

// DELETE /api/suppliers/:id
router.delete("/:id", async (req, res) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: "Supplier not found." });
    await supplier.destroy();
    res.json({ success: true });
  } catch (err) {
    console.error("Delete supplier error:", err);
    res.status(500).json({ error: "Failed to delete supplier." });
  }
});

export default router;
