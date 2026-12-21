import { Router } from 'express';
import * as authController from '../controllers/auth-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireSession } from '../middleware/auth.js';
import { authRateLimiter, changePasswordRateLimiter } from '../middleware/rate-limiter.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from '../validators/auth-validators.js';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  validate(registerSchema),
  asyncHandler(authController.register)
);
router.post('/login', authRateLimiter, validate(loginSchema), asyncHandler(authController.login));
router.post('/logout', asyncHandler(authController.logout));
router.get('/me', requireSession, asyncHandler(authController.me));
router.post(
  '/change-password',
  changePasswordRateLimiter,
  requireSession,
  validate(changePasswordSchema),
  asyncHandler(authController.changePassword)
);

export default router;
