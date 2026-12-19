import { Router } from 'express';
import * as alertController from '../controllers/alert-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listAlertsQuerySchema } from '../validators/alert-validators.js';
import { objectIdParamSchema } from '../validators/common-validators.js';

const router = Router();

router.use(requireAuth);

router.get('/count', asyncHandler(alertController.getAlertsCount));
router.get('/', validate(listAlertsQuerySchema, 'query'), asyncHandler(alertController.listAlerts));
router.patch(
  '/:id/acknowledge',
  validate(objectIdParamSchema, 'params'),
  asyncHandler(alertController.acknowledgeAlert)
);

export default router;
