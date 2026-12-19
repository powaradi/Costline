import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  // Skip in automated tests unless explicitly testing rate limiting
  skip: (req) => env.NODE_ENV === 'test' && req.headers['x-test-rate-limit'] !== 'true',
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many authentication attempts. Please try again in a minute.',
      },
    });
  },
});
