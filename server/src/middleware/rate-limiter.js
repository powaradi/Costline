import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function skipUnlessTestingRateLimit(req) {
  return env.NODE_ENV === 'test' && req.headers['x-test-rate-limit'] !== 'true';
}

function createJsonRateLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipUnlessTestingRateLimit,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message,
        },
      });
    },
  });
}

export const authRateLimiter = createJsonRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many authentication attempts. Please try again in a minute.',
});

export const changePasswordRateLimiter = createJsonRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many password change attempts. Please try again in a minute.',
});

export const heavyRateLimiter = createJsonRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many requests to this resource. Please slow down and try again shortly.',
});

export const apiRateLimiter = createJsonRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'API rate limit exceeded. Please try again in a minute.',
});
