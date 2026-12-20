import { Router } from 'express';
import alertRoutes from './alert-routes.js';
import analyticsRoutes from './analytics-routes.js';
import authRoutes from './auth-routes.js';
import budgetRoutes from './budget-routes.js';
import costRoutes from './cost-routes.js';
import demoRoutes from './demo-routes.js';
import healthRoutes from './health-routes.js';
import projectRoutes from './project-routes.js';
import reportRoutes from './report-routes.js';
import savingRoutes from './saving-routes.js';
import userRoutes from './user-routes.js';
import workspaceRoutes from './workspace-routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/projects', projectRoutes);
router.use('/costs', costRoutes);
router.use('/budgets', budgetRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/alerts', alertRoutes);
router.use('/savings', savingRoutes);
router.use('/reports', reportRoutes);
router.use('/demo', demoRoutes);
router.use('/workspace', workspaceRoutes);

export default router;
