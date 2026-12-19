import { Router } from 'express';
import * as budgetController from '../controllers/budget-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listBudgetsQuerySchema, upsertBudgetSchema } from '../validators/budget-validators.js';
import { objectIdParamSchema } from '../validators/common-validators.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  validate(listBudgetsQuerySchema, 'query'),
  asyncHandler(budgetController.listBudgets)
);
router.put(
  '/',
  requireRole('admin'),
  validate(upsertBudgetSchema),
  asyncHandler(budgetController.upsertBudget)
);
router.delete(
  '/:id',
  requireRole('admin'),
  validate(objectIdParamSchema, 'params'),
  asyncHandler(budgetController.deleteBudget)
);

export default router;
