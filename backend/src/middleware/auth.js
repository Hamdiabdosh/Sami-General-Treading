import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Role from "../models/Role.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.warn("WARNING: JWT_SECRET is not set. Auth will fail.");
}

/**
 * Verify JWT and attach user to request
 */
export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Access denied. No token provided." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findByPk(decoded.userId, {
      include: [{ model: Role, as: "Role", attributes: ["id", "name"] }],
      attributes: { exclude: ["passwordHash"] },
    });

    if (!user) {
      return res.status(401).json({ error: "User not found." });
    }

    if (!user.isActive) {
      return res.status(401).json({ error: "Account is deactivated." });
    }

    req.user = user;
    req.userRole = user.Role?.name || null;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token expired. Please log in again." });
    }
    return res.status(401).json({ error: "Invalid token." });
  }
};
