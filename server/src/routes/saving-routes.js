import { Router } from 'express';
import * as savingController from '../controllers/saving-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema } from '../validators/common-validators.js';
import {
  createSavingSchema,
  listSavingsQuerySchema,
  updateSavingSchema,
} from '../validators/saving-validators.js';

const router = Router();

router.use(requireAuth);

router.get('/summary', asyncHandler(savingController.getSavingsSummary));
router.get(
  '/',
  validate(listSavingsQuerySchema, 'query'),
  asyncHandler(savingController.listSavings)
);
router.post('/', validate(createSavingSchema), asyncHandler(savingController.createSaving));
router.get(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  asyncHandler(savingController.getSaving)
);
router.put(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  validate(updateSavingSchema),
  asyncHandler(savingController.updateSaving)
);
router.delete(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  asyncHandler(savingController.deleteSaving)
);

export default router;
