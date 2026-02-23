import rateLimit from "express-rate-limit";

/**
 * Create a rate limiter with configurable window and max requests
 * @param {number} windowMs - Window in milliseconds
 * @param {number} max - Max requests per window per IP
 */
export function createRateLimiter(windowMs, max) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later." },
  });
}

/** Global API: 200 requests per 15 min per IP */
export const globalLimiter = createRateLimiter(15 * 60 * 1000, 200);

/** Auth endpoints: 10 requests per 15 min per IP (login, refresh) */
export const authLimiter = createRateLimiter(15 * 60 * 1000, 10);
