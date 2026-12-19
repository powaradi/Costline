import { Router } from 'express';
import authRoutes from './auth-routes.js';
import costRoutes from './cost-routes.js';
import healthRoutes from './health-routes.js';
import projectRoutes from './project-routes.js';
import userRoutes from './user-routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/projects', projectRoutes);
router.use('/costs', costRoutes);

export default router;
