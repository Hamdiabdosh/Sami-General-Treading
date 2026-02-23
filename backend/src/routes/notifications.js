import express from "express";
import sequelize from "../config/database.js";
import Notification from "../models/Notification.js";
import NotificationRead from "../models/NotificationRead.js";
import { verifyToken } from "../middleware/auth.js";
import { requireRole } from "../middleware/roleCheck.js";

const router = express.Router();
router.use(verifyToken);

// Roles that can see stock notifications: Manager, Inventory Staff
const NOTIFICATION_ROLES = ["Manager", "Inventory Staff"];

/**
 * GET /api/notifications
 * Fetch unread notifications for the user based on role and branch
 * - Manager: sees all branches
 * - Inventory Staff: sees only their branch
 */
router.get("/", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.userRole;
    const userBranch = req.user.branch;
    const roleId = req.user.roleId ?? req.user.Role?.id;
    if (!roleId) {
      return res.status(500).json({ error: "User role not found." });
    }

    const where = {
      roleId,
    };

    // Inventory Staff: filter by their branch only
    if (userRole === "Inventory Staff" && userBranch) {
      where.branch = userBranch;
    }

    const notifications = await Notification.findAll({
      where,
      order: [[sequelize.col("created_at"), "DESC"]],
      limit: 50,
    });

    const readIds = await NotificationRead.findAll({
      where: { userId },
      attributes: ["notificationId"],
    });
    const readSet = new Set(readIds.map((r) => r.notificationId ?? r.get("notification_id")));

    const unread = notifications.filter((n) => !readSet.has(n.id));

    res.json(
      unread.map((n) => ({
        id: n.id,
        type: n.type,
        message: n.message,
        branch: n.branch,
        productId: n.productId,
        saleId: n.saleId,
        createdAt: n.createdAt,
      }))
    );
  } catch (err) {
    console.error("List notifications error:", err);
    res.status(500).json({
      error: "Failed to fetch notifications.",
      ...(process.env.NODE_ENV !== "production" && { message: err.message }),
    });
  }
});

/**
 * PATCH /api/notifications/:id/read
 * Mark a notification as read for the current user
 */
router.patch("/:id/read", requireRole("Manager", "Inventory Staff"), async (req, res) => {
  try {
    const notificationId = parseInt(req.params.id, 10);
    const userId = req.user.id;

    const notification = await Notification.findByPk(notificationId);
    if (!notification) {
      return res.status(404).json({ error: "Notification not found." });
    }

    // Verify user has access (same role, and if Inventory Staff, same branch)
    if (notification.roleId !== req.user.roleId) {
      return res.status(403).json({ error: "Access denied." });
    }
    if (req.userRole === "Inventory Staff" && req.user.branch && notification.branch !== req.user.branch) {
      return res.status(403).json({ error: "Access denied." });
    }

    await NotificationRead.findOrCreate({
      where: { userId, notificationId },
      defaults: {},
    });

    res.json({ success: true });
  } catch (err) {
    console.error("Mark notification read error:", err);
    res.status(500).json({ error: "Failed to mark notification as read." });
  }
});

export default router;
