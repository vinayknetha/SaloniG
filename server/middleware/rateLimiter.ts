import rateLimit from 'express-rate-limit';

const isDev = process.env.NODE_ENV === 'development';

/**
 * General API rate limiter
 * Limits each IP to 100 requests per 15-minute window
 * High limit in development mode
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDev ? 10000 : 2000, // High limit in dev, 2000 in production
  message: {
    success: false,
    error: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
  validate: { xForwardedForHeader: false },
});

/**
 * Stricter rate limiter for write operations (POST, PUT, PATCH, DELETE)
 * Limits each IP to 20 write requests per minute
 */
export const writeLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: isDev ? 10000 : 200, // High limit in dev
  message: {
    success: false,
    error: 'WRITE_RATE_LIMIT_EXCEEDED',
    message: 'Too many write requests, please slow down'
  },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

/**
 * Very strict rate limiter for authentication endpoints
 * Limits each IP to 5 attempts per 15-minute window
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDev ? 10000 : 15, // High limit in dev
  message: {
    success: false,
    error: 'AUTH_RATE_LIMIT_EXCEEDED',
    message: 'Too many authentication attempts, please try again in 15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  validate: { xForwardedForHeader: false },
});

/**
 * Burst limiter for specific endpoints that might be called rapidly
 * Allows 10 requests per second
 */
export const burstLimiter = rateLimit({
  windowMs: 1000, // 1 second
  max: isDev ? 10000 : 10, // High limit in dev
  message: {
    success: false,
    error: 'BURST_LIMIT_EXCEEDED',
    message: 'Request rate too high, please slow down'
  },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});
