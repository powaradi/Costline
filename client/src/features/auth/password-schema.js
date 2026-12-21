import { z } from 'zod';

export const PASSWORD_RULES_HINT =
  'Password must be 8–128 characters and include at least one letter and one number.';

export const clientPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');
