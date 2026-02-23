import express from "express";
import bcrypt from "bcrypt";
import { Op } from "sequelize";
import User from "../models/User.js";
import Role from "../models/Role.js";
import AuditLog from "../models/AuditLog.js";
import ExpenseCategory from "../models/ExpenseCategory.js";
import Expense from "../models/Expense.js";
import AdjustmentType from "../models/AdjustmentType.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";
import { logAudit, getRequestMeta } from "../services/auditService.js";

const router = express.Router();
const SALT_ROUNDS = 10;

// All admin routes require authentication and System Admin role
router.use(verifyToken);
router.use(requireRole("System Admin"));

/**
 * GET /api/admin/users
 * List all users (System Admin only)
 */
router.get("/users", async (req, res) => {
  try {
    const users = await User.findAll({
      include: [{ model: Role, as: "Role", attributes: ["id", "name"] }],
      order: [["createdAt", "DESC"]],
    });

    res.json(
      users.map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.Role?.name,
        branch: u.branch,
        isActive: u.isActive,
        createdAt: u.createdAt,
      }))
    );
  } catch (err) {
    console.error("List users error:", err);
    res.status(500).json({ error: "Failed to fetch users." });
  }
});

/**
 * POST /api/admin/users
 * Create new employee (System Admin only)
 * Passwords are hashed with Bcrypt before saving
 */
router.post("/users", async (req, res) => {
  try {
    const { username, email, password, firstName, lastName, roleId, branch } = req.body;

    if (!username || !email || !password || !firstName || !lastName || !roleId) {
      return res.status(400).json({
        error: "Username, email, password, first name, last name, and role are required.",
      });
    }

    // Validate role exists
    const role = await Role.findByPk(roleId);
    if (!role) {
      return res.status(400).json({ error: "Invalid role selected." });
    }

    // Check unique username
    const existingUsername = await User.findOne({ where: { username: username.trim() } });
    if (existingUsername) {
      return res.status(400).json({ error: "Username already exists." });
    }

    // Check unique email
    const existingEmail = await User.findOne({ where: { email: email.trim().toLowerCase() } });
    if (existingEmail) {
      return res.status(400).json({ error: "Email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await User.create({
      roleId,
      username: username.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      branch: branch || "Konel",
    });

    const createdUser = await User.findByPk(user.id, {
      include: [{ model: Role, as: "Role", attributes: ["id", "name"] }],
    });

    const { ip, userAgent } = getRequestMeta(req);
    await logAudit({ action: "user_created", userId: req.user.id, username: req.user.username, ip, userAgent, resourceType: "user", resourceId: createdUser.id, details: { targetUserId: createdUser.id } });

    res.status(201).json({
      id: createdUser.id,
      username: createdUser.username,
      email: createdUser.email,
      firstName: createdUser.firstName,
      lastName: createdUser.lastName,
      role: createdUser.Role?.name,
      branch: createdUser.branch,
      isActive: createdUser.isActive,
      createdAt: createdUser.createdAt,
    });
  } catch (err) {
    console.error("Create user error:", err);
    res.status(500).json({ error: "Failed to create user." });
  }
});

/**
 * GET /api/admin/audit-logs
 * List audit logs (System Admin only)
 * Query: action, userId, from, to, limit
 */
router.get("/audit-logs", async (req, res) => {
  try {
    const { action, userId, from, to, limit = "100" } = req.query;
    const where = {};

    if (action) where.action = action;
    if (userId) where.userId = userId;
    if (from || to) {
      const dateFilter = {};
      if (from) dateFilter[Op.gte] = new Date(from);
      if (to) dateFilter[Op.lte] = new Date(to);
      where.createdAt = dateFilter;
    }

    const logs = await AuditLog.findAll({
      where,
      order: [["createdAt", "DESC"]],
      limit: Math.min(parseInt(limit, 10) || 100, 500),
    });

    res.json(
      logs.map((l) => ({
        id: l.id,
        action: l.action,
        userId: l.userId,
        username: l.username,
        ipAddress: l.ipAddress,
        userAgent: l.userAgent,
        resourceType: l.resourceType,
        resourceId: l.resourceId,
        details: l.details,
        success: l.success,
        createdAt: l.createdAt,
      }))
    );
  } catch (err) {
    console.error("Audit logs error:", err);
    res.status(500).json({ error: "Failed to fetch audit logs." });
  }
});

/**
 * GET /api/admin/roles
 * List all roles (for dropdown when creating users)
 */
router.get("/roles", async (req, res) => {
  try {
    const roles = await Role.findAll({ order: [["id", "ASC"]] });
    res.json(roles.map((r) => ({ id: r.id, name: r.name, description: r.description })));
  } catch (err) {
    console.error("List roles error:", err);
    res.status(500).json({ error: "Failed to fetch roles." });
  }
});

/**
 * GET /api/admin/expense-categories
 * List expense categories (admin view)
 */
router.get("/expense-categories", async (req, res) => {
  try {
    const categories = await ExpenseCategory.findAll({
      order: [["sortOrder", "ASC"], ["name", "ASC"]],
    });
    res.json(categories.map((c) => ({ id: c.id, name: c.name, isSystem: c.isSystem, sortOrder: c.sortOrder })));
  } catch (err) {
    console.error("List expense categories error:", err);
    res.status(500).json({ error: "Failed to fetch expense categories." });
  }
});

/**
 * POST /api/admin/expense-categories
 * Create expense category
 */
router.post("/expense-categories", async (req, res) => {
  try {
    const { name, sortOrder } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: "Category name is required." });
    }
    const existing = await ExpenseCategory.findOne({ where: { name: name.trim() } });
    if (existing) {
      return res.status(400).json({ error: "Category name already exists." });
    }
    const category = await ExpenseCategory.create({
      name: name.trim(),
      isSystem: false,
      sortOrder: parseInt(sortOrder, 10) || 0,
    });
    res.status(201).json({ id: category.id, name: category.name, isSystem: category.isSystem, sortOrder: category.sortOrder });
  } catch (err) {
    console.error("Create expense category error:", err);
    res.status(500).json({ error: "Failed to create expense category." });
  }
});

/**
 * PUT /api/admin/expense-categories/:id
 * Update expense category (name, sortOrder only; isSystem cannot be changed)
 */
router.put("/expense-categories/:id", async (req, res) => {
  try {
    const category = await ExpenseCategory.findByPk(req.params.id);
    if (!category) return res.status(404).json({ error: "Expense category not found." });
    const { name, sortOrder } = req.body;
    if (name !== undefined) {
      const trimmed = name?.trim();
      if (!trimmed) return res.status(400).json({ error: "Category name cannot be empty." });
      const existing = await ExpenseCategory.findOne({ where: { name: trimmed } });
      if (existing && existing.id !== category.id) {
        return res.status(400).json({ error: "Category name already exists." });
      }
      category.name = trimmed;
    }
    if (sortOrder !== undefined) category.sortOrder = parseInt(sortOrder, 10) || 0;
    await category.save();
    res.json({ id: category.id, name: category.name, isSystem: category.isSystem, sortOrder: category.sortOrder });
  } catch (err) {
    console.error("Update expense category error:", err);
    res.status(500).json({ error: "Failed to update expense category." });
  }
});

/**
 * DELETE /api/admin/expense-categories/:id
 * Delete expense category (block if in use)
 */
router.delete("/expense-categories/:id", async (req, res) => {
  try {
    const category = await ExpenseCategory.findByPk(req.params.id);
    if (!category) return res.status(404).json({ error: "Expense category not found." });
    if (category.isSystem) {
      return res.status(400).json({ error: "System categories cannot be deleted." });
    }
    const inUse = await Expense.findOne({ where: { categoryId: category.id } });
    if (inUse) {
      return res.status(400).json({ error: "Category is in use by expenses. Cannot delete." });
    }
    await category.destroy();
    res.json({ success: true });
  } catch (err) {
    console.error("Delete expense category error:", err);
    res.status(500).json({ error: "Failed to delete expense category." });
  }
});

/**
 * GET /api/admin/adjustment-types
 * List adjustment types (admin view)
 */
router.get("/adjustment-types", async (req, res) => {
  try {
    const types = await AdjustmentType.findAll({ order: [["name", "ASC"]] });
    res.json(types.map((t) => ({ id: t.id, name: t.name, isPositive: t.isPositive, isReconciliation: t.isReconciliation, isSystem: t.isSystem })));
  } catch (err) {
    console.error("List adjustment types error:", err);
    res.status(500).json({ error: "Failed to fetch adjustment types." });
  }
});

/**
 * POST /api/admin/adjustment-types
 * Create adjustment type
 */
router.post("/adjustment-types", async (req, res) => {
  try {
    const { name, isPositive } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: "Adjustment type name is required." });
    }
    const existing = await AdjustmentType.findOne({ where: { name: name.trim() } });
    if (existing) {
      return res.status(400).json({ error: "Adjustment type name already exists." });
    }
    const type = await AdjustmentType.create({
      name: name.trim(),
      isPositive: !!isPositive,
      isReconciliation: false,
      isSystem: false,
    });
    res.status(201).json({ id: type.id, name: type.name, isPositive: type.isPositive, isReconciliation: type.isReconciliation });
  } catch (err) {
    console.error("Create adjustment type error:", err);
    res.status(500).json({ error: "Failed to create adjustment type." });
  }
});

export default router;
