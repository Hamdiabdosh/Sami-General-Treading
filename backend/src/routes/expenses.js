import express from "express";
import { Op } from "sequelize";
import Expense from "../models/Expense.js";
import ExpenseCategory from "../models/ExpenseCategory.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";

const router = express.Router();
router.use(verifyToken);
router.use(requireRole("Manager", "Accountant"));

// GET /api/expenses/categories - List expense categories (for dropdown)
router.get("/categories", async (req, res) => {
  try {
    const categories = await ExpenseCategory.findAll({
      order: [["sortOrder", "ASC"], ["name", "ASC"]],
    });
    res.json(categories.map((c) => ({ id: c.id, name: c.name, isSystem: c.isSystem })));
  } catch (err) {
    console.error("List expense categories error:", err);
    res.status(500).json({ error: "Failed to fetch expense categories." });
  }
});

// List expenses (with filters)
router.get("/", async (req, res) => {
  try {
    const { branch, from, to } = req.query;
    const where = {};
    if (branch) where.branch = branch;
    if (from || to) {
      where.date = {};
      if (from) where.date[Op.gte] = from;
      if (to) where.date[Op.lte] = to;
    }

    const expenses = await Expense.findAll({
      where,
      include: [{ model: ExpenseCategory, as: "ExpenseCategory", attributes: ["id", "name"] }],
      order: [["date", "DESC"], ["createdAt", "DESC"]],
      limit: 500,
    });

    res.json(expenses.map((e) => ({
      id: e.id,
      categoryId: e.categoryId,
      category: e.ExpenseCategory?.name,
      amount: parseFloat(e.amount) || 0,
      date: e.date,
      branch: e.branch,
      description: e.description,
      createdAt: e.createdAt,
    })));
  } catch (err) {
    console.error("List expenses error:", err);
    res.status(500).json({ error: "Failed to fetch expenses." });
  }
});

// Create expense
router.post("/", async (req, res) => {
  try {
    const { categoryId, category, amount, date, branch, description } = req.body;
    const catId = categoryId != null ? parseInt(categoryId, 10) : null;
    const catName = category?.trim();

    let resolvedCategoryId = catId;
    if (!resolvedCategoryId && catName) {
      const cat = await ExpenseCategory.findOne({ where: { name: catName } });
      resolvedCategoryId = cat?.id;
    }
    if (!resolvedCategoryId) {
      return res.status(400).json({ error: "Valid category is required. Use categoryId or category name." });
    }
    const catExists = await ExpenseCategory.findByPk(resolvedCategoryId);
    if (!catExists) {
      return res.status(400).json({ error: "Invalid category." });
    }

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt < 0) {
      return res.status(400).json({ error: "Valid positive amount is required." });
    }
    if (!date) {
      return res.status(400).json({ error: "Date is required." });
    }
    const br = branch || "Konel";
    if (!["Konel", "Sabiyan"].includes(br)) {
      return res.status(400).json({ error: "Branch must be Konel or Sabiyan." });
    }

    const expense = await Expense.create({
      categoryId: resolvedCategoryId,
      amount: amt,
      date,
      branch: br,
      description: description?.trim() || null,
    });

    const expenseCategory = await ExpenseCategory.findByPk(expense.categoryId);

    res.status(201).json({
      id: expense.id,
      categoryId: expense.categoryId,
      category: expenseCategory?.name,
      amount: parseFloat(expense.amount) || 0,
      date: expense.date,
      branch: expense.branch,
      description: expense.description,
      createdAt: expense.createdAt,
    });
  } catch (err) {
    console.error("Create expense error:", err);
    res.status(500).json({ error: err.message || "Failed to create expense." });
  }
});

// Summary (total by category, by branch)
router.get("/summary", async (req, res) => {
  try {
    const { branch, from, to } = req.query;
    const where = {};
    if (branch) where.branch = branch;
    if (from || to) {
      where.date = {};
      if (from) where.date[Op.gte] = from;
      if (to) where.date[Op.lte] = to;
    }

    const expenses = await Expense.findAll({
      where,
      include: [{ model: ExpenseCategory, as: "ExpenseCategory", attributes: ["id", "name"] }],
    });

    let totalAmount = 0;
    const byCategory = {};
    const byBranch = { Konel: 0, Sabiyan: 0 };

    for (const e of expenses) {
      const amt = parseFloat(e.amount) || 0;
      totalAmount += amt;
      const catName = e.ExpenseCategory?.name || "Other";
      byCategory[catName] = (byCategory[catName] || 0) + amt;
      if (e.branch && byBranch[e.branch] !== undefined) byBranch[e.branch] += amt;
    }

    res.json({ totalAmount, byCategory, byBranch });
  } catch (err) {
    console.error("Expense summary error:", err);
    res.status(500).json({ error: "Failed to fetch expense summary." });
  }
});

export default router;
