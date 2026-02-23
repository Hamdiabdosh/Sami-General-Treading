import AuditLog from "../models/AuditLog.js";

/**
 * Log a security-relevant audit event
 * @param {Object} opts
 * @param {string} opts.action - e.g. login_success, login_failed, logout, account_locked
 * @param {number|null} opts.userId
 * @param {string|null} opts.username
 * @param {string|null} opts.ip
 * @param {string|null} opts.userAgent
 * @param {string|null} opts.resourceType
 * @param {number|null} opts.resourceId
 * @param {Object|null} opts.details
 * @param {boolean} opts.success
 */
export async function logAudit(opts) {
  try {
    await AuditLog.create({
      action: opts.action,
      userId: opts.userId ?? null,
      username: opts.username ?? null,
      ipAddress: opts.ip ?? null,
      userAgent: opts.userAgent ?? null,
      resourceType: opts.resourceType ?? null,
      resourceId: opts.resourceId ?? null,
      details: opts.details ?? null,
      success: opts.success ?? true,
    });
  } catch (err) {
    console.error("Audit log error:", err);
  }
}

export function getRequestMeta(req) {
  return {
    ip: req.ip || req.connection?.remoteAddress || null,
    userAgent: req.get("User-Agent") || null,
  };
}
