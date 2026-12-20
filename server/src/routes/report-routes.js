import { Router } from 'express';
import * as reportController from '../controllers/report-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth } from '../middleware/auth.js';
import { heavyRateLimiter } from '../middleware/rate-limiter.js';
import { validate } from '../middleware/validate.js';
import { monthlyReportQuerySchema } from '../validators/analytics-validators.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/monthly.csv',
  heavyRateLimiter,
  validate(monthlyReportQuerySchema, 'query'),
  asyncHandler(reportController.downloadMonthlyCsv)
);

export default router;
