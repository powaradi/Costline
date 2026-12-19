import { z } from 'zod';
import { passwordSchema } from './auth-validators.js';

export const createUserSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: passwordSchema.optional(),
});
