import { Router } from 'express';
import * as workspaceController from '../controllers/workspace-controller.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateWorkspaceSettingsSchema } from '../validators/workspace-validators.js';

const router = Router();

router.use(requireAuth);

router.get('/settings', asyncHandler(workspaceController.getSettings));
router.patch(
  '/settings',
  requireRole('admin'),
  validate(updateWorkspaceSettingsSchema),
  asyncHandler(workspaceController.updateSettings)
);

export default router;
