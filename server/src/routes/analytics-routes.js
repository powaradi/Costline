import { Router } from 'express';
import * as analyticsController from '../controllers/analytics-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  breakdownQuerySchema,
  summaryQuerySchema,
  topDriversQuerySchema,
  trendQuerySchema,
} from '../validators/analytics-validators.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/summary',
  validate(summaryQuerySchema, 'query'),
  asyncHandler(analyticsController.getSummary)
);
router.get(
  '/trend',
  validate(trendQuerySchema, 'query'),
  asyncHandler(analyticsController.getTrend)
);
router.get(
  '/breakdown',
  validate(breakdownQuerySchema, 'query'),
  asyncHandler(analyticsController.getBreakdown)
);
router.get(
  '/top-drivers',
  validate(topDriversQuerySchema, 'query'),
  asyncHandler(analyticsController.getTopDrivers)
);

export default router;
