import { Router } from 'express';
import * as demoController from '../controllers/demo-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { heavyRateLimiter } from '../middleware/rate-limiter.js';

const router = Router();

router.use(requireAuth, requireRole('admin'), heavyRateLimiter);

router.post('/seed', asyncHandler(demoController.seedDemo));
router.delete('/reset', asyncHandler(demoController.resetDemo));

export default router;
