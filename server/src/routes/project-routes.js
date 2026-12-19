import { Router } from 'express';
import * as projectController from '../controllers/project-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema, paginationQuerySchema } from '../validators/common-validators.js';
import { createProjectSchema, updateProjectSchema } from '../validators/project-validators.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  validate(paginationQuerySchema, 'query'),
  asyncHandler(projectController.listProjects)
);
router.post(
  '/',
  requireRole('admin'),
  validate(createProjectSchema),
  asyncHandler(projectController.createProject)
);
router.get(
  '/:id',
  validate(objectIdParamSchema, 'params'),
  asyncHandler(projectController.getProject)
);
router.put(
  '/:id',
  requireRole('admin'),
  validate(objectIdParamSchema, 'params'),
  validate(updateProjectSchema),
  asyncHandler(projectController.updateProject)
);
router.delete(
  '/:id',
  requireRole('admin'),
  validate(objectIdParamSchema, 'params'),
  asyncHandler(projectController.deleteProject)
);

export default router;
