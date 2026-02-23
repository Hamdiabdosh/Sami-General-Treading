import crypto from "crypto";
import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import Role from "../models/Role.js";
import RefreshToken from "../models/RefreshToken.js";
import { verifyToken } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { logAudit, getRequestMeta } from "../services/auditService.js";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "15m";
const REFRESH_TOKEN_DAYS = parseInt(process.env.REFRESH_TOKEN_DAYS || "7", 10);
const LOCKOUT_THRESHOLD = parseInt(process.env.LOCKOUT_THRESHOLD || "5", 10);
const LOCKOUT_DURATION_MINUTES = parseInt(process.env.LOCKOUT_DURATION_MINUTES || "15", 10);

function parseExpiryToSeconds(expiry) {
  const match = expiry.match(/^(\d+)([smhd])$/);
  if (!match) return 900;
  const [, num, unit] = match;
  const n = parseInt(num, 10);
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return n * (multipliers[unit] || 60);
}

async function createRefreshToken(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_DAYS);
  await RefreshToken.create({ userId, tokenHash, expiresAt });
  return { refreshToken: token };
}

/**
 * POST /api/auth/login
 * Validates credentials and returns JWT
 */
router.post("/login", authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const { ip, userAgent } = getRequestMeta(req);
    const user = await User.scope("withPassword").findOne({
      where: { username: username.trim() },
      include: [{ model: Role, as: "Role", attributes: ["id", "name"] }],
    });

    if (!user) {
      await logAudit({ action: "login_failed", username: username.trim(), ip, userAgent, details: { reason: "user_not_found" }, success: false });
      return res.status(401).json({ error: "Invalid credentials." });
    }

    if (!user.isActive) {
      await logAudit({ action: "login_failed", userId: user.id, username: user.username, ip, userAgent, details: { reason: "account_deactivated" }, success: false });
      return res.status(401).json({ error: "Account is deactivated. Contact an administrator." });
    }

    // Account lockout check
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      await logAudit({ action: "account_locked", userId: user.id, username: user.username, ip, userAgent, details: { lockedUntil: user.lockedUntil }, success: false });
      return res.status(423).json({
        error: "Account locked due to too many failed login attempts. Try again later.",
        lockedUntil: user.lockedUntil,
      });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const updates = { failedLoginAttempts: attempts };
      if (attempts >= LOCKOUT_THRESHOLD) {
        const lockedUntil = new Date();
        lockedUntil.setMinutes(lockedUntil.getMinutes() + LOCKOUT_DURATION_MINUTES);
        updates.lockedUntil = lockedUntil;
        await logAudit({ action: "account_locked", userId: user.id, username: user.username, ip, userAgent, details: { lockedUntil }, success: false });
      }
      await user.update(updates);
      await logAudit({ action: "login_failed", userId: user.id, username: user.username, ip, userAgent, details: { reason: "invalid_password" }, success: false });
      return res.status(401).json({ error: "Invalid credentials." });
    }

    // Successful login: reset lockout
    await user.update({ failedLoginAttempts: 0, lockedUntil: null });
    await logAudit({ action: "login_success", userId: user.id, username: user.username, ip, userAgent });

    const token = jwt.sign(
      { userId: user.id, role: user.Role?.name },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    const expiresInSeconds = parseExpiryToSeconds(JWT_EXPIRES_IN);
    const { refreshToken } = await createRefreshToken(user.id);

    res.json({
      token,
      refreshToken,
      expiresIn: expiresInSeconds,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone || null,
        profileImageUrl: user.profileImageUrl || null,
        role: user.Role?.name,
        branch: user.branch,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "An error occurred during login." });
  }
});

/**
 * GET /api/auth/me
 * Returns current user from JWT (for session restoration)
 */
router.get("/me", verifyToken, (req, res) => {
  res.json({
    id: req.user.id,
    username: req.user.username,
    email: req.user.email,
    firstName: req.user.firstName,
    lastName: req.user.lastName,
    phone: req.user.phone || null,
    profileImageUrl: req.user.profileImageUrl || null,
    role: req.userRole,
    branch: req.user.branch,
  });
});

/**
 * PATCH /api/auth/profile
 * Update current user's profile (phone, profileImageUrl)
 */
router.patch("/profile", verifyToken, async (req, res) => {
  try {
    const { phone, profileImageUrl } = req.body;
    const updates = {};
    if (phone !== undefined) updates.phone = phone?.trim() || null;
    if (profileImageUrl !== undefined) updates.profileImageUrl = profileImageUrl?.trim() || null;
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No valid fields to update." });
    }
    await req.user.update(updates);
    const user = await User.findByPk(req.user.id, {
      attributes: { exclude: ["passwordHash"] },
      include: [{ model: Role, as: "Role", attributes: ["id", "name"] }],
    });
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone || null,
      profileImageUrl: user.profileImageUrl || null,
      role: user.Role?.name,
      branch: user.branch,
    });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ error: "Failed to update profile." });
  }
});

/**
 * POST /api/auth/refresh
 * Exchange refresh token for new access token (rotation)
 */
router.post("/refresh", authLimiter, async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: "Refresh token is required." });
    }

    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    const rt = await RefreshToken.findOne({
      where: { tokenHash, revoked: false },
      include: [{ model: User, include: [{ model: Role, as: "Role", attributes: ["id", "name"] }] }],
    });

    if (!rt || !rt.User) {
      return res.status(401).json({ error: "Invalid or expired refresh token." });
    }
    if (new Date(rt.expiresAt) < new Date()) {
      await rt.update({ revoked: true });
      return res.status(401).json({ error: "Refresh token has expired." });
    }

    const user = rt.User;
    if (!user.isActive) {
      await rt.update({ revoked: true });
      return res.status(401).json({ error: "Account is deactivated." });
    }

    await rt.update({ revoked: true });
    const { refreshToken: newRefreshToken } = await createRefreshToken(user.id);

    const { ip, userAgent } = getRequestMeta(req);
    await logAudit({ action: "refresh_token_used", userId: user.id, username: user.username, ip, userAgent });

    const token = jwt.sign(
      { userId: user.id, role: user.Role?.name },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );
    const expiresInSeconds = parseExpiryToSeconds(JWT_EXPIRES_IN);

    res.json({
      token,
      refreshToken: newRefreshToken,
      expiresIn: expiresInSeconds,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone || null,
        profileImageUrl: user.profileImageUrl || null,
        role: user.Role?.name,
        branch: user.branch,
      },
    });
  } catch (err) {
    console.error("Refresh error:", err);
    res.status(500).json({ error: "An error occurred during token refresh." });
  }
});

/**
 * POST /api/auth/verify-manager
 * Verifies Manager credentials for price override (discounts). Returns short-lived override token.
 * Used when Cashier applies a price below retail - Manager must authorize.
 */
router.post("/verify-manager", authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    const { ip, userAgent } = getRequestMeta(req);
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const user = await User.scope("withPassword").findOne({
      where: { username: username.trim() },
      include: [{ model: Role, as: "Role", attributes: ["id", "name"] }],
    });

    if (!user || !user.isActive) {
      await logAudit({ action: "verify_manager_failed", username: username?.trim(), ip, userAgent, details: { reason: "user_not_found_or_inactive" }, success: false });
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      await logAudit({ action: "verify_manager_failed", userId: user.id, username: user.username, ip, userAgent, details: { reason: "invalid_password" }, success: false });
      return res.status(401).json({ error: "Invalid credentials." });
    }

    if (user.Role?.name !== "Manager") {
      await logAudit({ action: "verify_manager_failed", userId: user.id, username: user.username, ip, userAgent, details: { reason: "not_manager_role" }, success: false });
      return res.status(403).json({ error: "Only a Manager can authorize price overrides." });
    }

    const jti = crypto.randomUUID();
    const overrideToken = jwt.sign(
      { purpose: "price_override", managerId: user.id, role: "Manager", jti },
      JWT_SECRET,
      { expiresIn: "2m", jwtid: jti }
    );

    res.json({ success: true, overrideToken });
  } catch (err) {
    console.error("Verify manager error:", err);
    res.status(500).json({ error: "An error occurred during verification." });
  }
});

/**
 * POST /api/auth/logout
 * Revoke refresh token if provided
 */
router.post("/logout", async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
      const rt = await RefreshToken.findOne({ where: { tokenHash }, include: [{ model: User }] });
      await RefreshToken.update({ revoked: true }, { where: { tokenHash } });
      if (rt?.User) {
        const { ip, userAgent } = getRequestMeta(req);
        await logAudit({ action: "logout", userId: rt.User.id, username: rt.User.username, ip, userAgent });
      }
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({ error: "An error occurred during logout." });
  }
});

export default router;
