import { Router } from 'express';
import * as userController from '../controllers/user-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { heavyRateLimiter } from '../middleware/rate-limiter.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema, paginationQuerySchema } from '../validators/common-validators.js';
import { createUserSchema } from '../validators/user-validators.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', validate(paginationQuerySchema, 'query'), asyncHandler(userController.listUsers));
router.post(
  '/',
  heavyRateLimiter,
  validate(createUserSchema),
  asyncHandler(userController.createUser)
);
router.delete(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  asyncHandler(userController.deleteUser)
);

export default router;
