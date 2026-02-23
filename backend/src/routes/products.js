import express from "express";
import { Op } from "sequelize";
import { Product, ProductStock } from "../models/index.js";
import Category from "../models/Category.js";
import Supplier from "../models/Supplier.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";

const router = express.Router();
router.use(verifyToken);
router.use(requireRole("Manager", "Inventory Staff", "Cashier"));

// GET /api/products/categories - List categories
router.get("/categories", async (req, res) => {
  try {
    const categories = await Category.findAll({ order: [["name", "ASC"]] });
    res.json(categories);
  } catch (err) {
    console.error("List categories error:", err);
    res.status(500).json({ error: "Failed to fetch categories." });
  }
});

// POST /api/products/categories - Create category
router.post("/categories", async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: "Category name is required." });
    }
    const existing = await Category.findOne({ where: { name: name.trim() } });
    if (existing) {
      return res.status(400).json({ error: "Category already exists." });
    }
    const category = await Category.create({
      name: name.trim(),
      description: description?.trim() || null,
    });
    res.status(201).json(category);
  } catch (err) {
    console.error("Create category error:", err);
    res.status(500).json({ error: "Failed to create category." });
  }
});

// GET /api/products - Product catalog. branch= filter for Inventory Staff.
router.get("/", async (req, res) => {
  try {
    const { search, categoryId, branch } = req.query;
    const where = { isActive: true };
    if (categoryId) where.categoryId = categoryId;
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { sku: { [Op.like]: `%${search}%` } },
      ];
    }
    const stockInclude = {
      model: ProductStock,
      as: "ProductStocks",
      attributes: ["branch", "quantity", "lowThreshold"],
      ...(branch && { where: { branch } }),
    };
    const products = await Product.findAll({
      where,
      include: [
        { model: Category, as: "Category", attributes: ["id", "name"] },
        { model: Supplier, as: "Supplier", attributes: ["id", "name", "leadTimeDays"], required: false },
        stockInclude,
      ],
      order: [["name", "ASC"]],
    });
    const hideFinancials = req.userRole === "Inventory Staff";
    const result = products.map((p) => {
      const stocks = p.ProductStocks || [];
      const totalStock = stocks.reduce((sum, s) => sum + (s.quantity || 0), 0);
      const konelStock = stocks.find((s) => s.branch === "Konel");
      const sabiyanStock = stocks.find((s) => s.branch === "Sabiyan");
      const item = {
        id: p.id,
        sku: p.sku,
        name: p.name,
        description: p.description,
        imageUrl: p.imageUrl,
        categoryId: p.categoryId,
        category: p.Category?.name,
        supplierId: p.supplierId,
        supplierName: p.Supplier?.name,
        leadTimeDays: p.Supplier?.leadTimeDays,
        totalStock,
        stocks: {
          Konel: konelStock ? { quantity: konelStock.quantity, lowThreshold: konelStock.lowThreshold } : { quantity: 0, lowThreshold: 0 },
          Sabiyan: sabiyanStock ? { quantity: sabiyanStock.quantity, lowThreshold: sabiyanStock.lowThreshold } : { quantity: 0, lowThreshold: 0 },
        },
      };
      if (!hideFinancials) {
        item.costPrice = parseFloat(p.costPrice) || 0;
        item.retailPrice = parseFloat(p.retailPrice) || parseFloat(p.unitPrice) || 0;
        item.wholesalePrice = parseFloat(p.wholesalePrice) || 0;
      }
      return item;
    });
    res.json(result);
  } catch (err) {
    console.error("List products error:", err);
    res.status(500).json({ error: "Failed to fetch products." });
  }
});

// POST /api/products - Register new product (Inventory Staff)
router.post("/", async (req, res) => {
  try {
    const { name, categoryId, supplierId, sku, description, imageUrl, costPrice, retailPrice, wholesalePrice } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: "Product name is required." });
    }
    if (sku) {
      const existing = await Product.findOne({ where: { sku: sku.trim() } });
      if (existing) return res.status(400).json({ error: "SKU already exists." });
    }
    const product = await Product.create({
      name: name.trim(),
      categoryId: categoryId || null,
      supplierId: supplierId || null,
      sku: sku?.trim() || null,
      description: description?.trim() || null,
      imageUrl: imageUrl?.trim() || null,
      costPrice: parseFloat(costPrice) || 0,
      retailPrice: parseFloat(retailPrice) || 0,
      wholesalePrice: parseFloat(wholesalePrice) || 0,
      unitPrice: parseFloat(retailPrice) || 0,
    });
    res.status(201).json(product);
  } catch (err) {
    console.error("Create product error:", err);
    res.status(500).json({ error: "Failed to create product." });
  }
});

// PUT /api/products/:id - Update product
router.put("/:id", async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found." });
    const { name, categoryId, supplierId, sku, description, imageUrl, costPrice, retailPrice, wholesalePrice } = req.body;
    if (sku && sku !== product.sku) {
      const existing = await Product.findOne({ where: { sku: sku.trim() } });
      if (existing) return res.status(400).json({ error: "SKU already exists." });
    }
    await product.update({
      name: name?.trim() ?? product.name,
      categoryId: categoryId !== undefined ? categoryId : product.categoryId,
      supplierId: supplierId !== undefined ? (supplierId || null) : product.supplierId,
      sku: sku !== undefined ? (sku?.trim() || null) : product.sku,
      description: description !== undefined ? (description?.trim() || null) : product.description,
      imageUrl: imageUrl !== undefined ? (imageUrl?.trim() || null) : product.imageUrl,
      costPrice: costPrice !== undefined ? parseFloat(costPrice) || 0 : product.costPrice,
      retailPrice: retailPrice !== undefined ? parseFloat(retailPrice) || 0 : product.retailPrice,
      wholesalePrice: wholesalePrice !== undefined ? parseFloat(wholesalePrice) || 0 : product.wholesalePrice,
    });
    res.json(product);
  } catch (err) {
    console.error("Update product error:", err);
    res.status(500).json({ error: "Failed to update product." });
  }
});

export default router;
