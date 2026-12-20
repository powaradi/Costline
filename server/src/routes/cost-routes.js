import { Router } from 'express';
import * as costController from '../controllers/cost-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth } from '../middleware/auth.js';
import { heavyRateLimiter } from '../middleware/rate-limiter.js';
import { uploadCsv } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema } from '../validators/common-validators.js';
import {
  createCostSchema,
  importCostsQuerySchema,
  listCostsQuerySchema,
  updateCostSchema,
} from '../validators/cost-validators.js';

const router = Router();

router.use(requireAuth);

router.get('/import/template', costController.getImportTemplate);
router.post(
  '/import',
  heavyRateLimiter,
  validate(importCostsQuerySchema, 'query'),
  costController.requireAdminForMissingProjects,
  uploadCsv,
  asyncHandler(costController.importCosts)
);

router.get('/', validate(listCostsQuerySchema, 'query'), asyncHandler(costController.listCosts));
router.post('/', validate(createCostSchema), asyncHandler(costController.createCost));
router.get('/:id', validate(objectIdParamSchema, 'params'), asyncHandler(costController.getCost));
router.put(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  validate(updateCostSchema),
  asyncHandler(costController.updateCost)
);
router.delete(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  asyncHandler(costController.deleteCost)
);

export default router;
