import { z } from 'zod';
import { SAVING_STATUSES } from '../models/saving.js';
import { rupeesToPaise } from '../utils/money.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);

const savingAmountSchema = z.union([z.number(), z.string()]).transform((val, ctx) => {
  try {
    return rupeesToPaise(val);
  } catch (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: err.message,
    });
    return z.NEVER;
  }
});

export const listSavingsQuerySchema = z.object({
  status: z.preprocess(emptyToUndefined, z.enum(SAVING_STATUSES).optional()),
  project: z.preprocess(
    emptyToUndefined,
    z.string().regex(OBJECT_ID_REGEX, 'Invalid project ID').optional()
  ),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(20)),
});

export const createSavingSchema = z.object({
  project: z.preprocess(
    (val) => (val === '' ? null : val),
    z.string().regex(OBJECT_ID_REGEX, 'Invalid project ID').nullable().optional().default(null)
  ),
  title: z.string().trim().min(1, 'Title is required').max(150),
  description: z.string().trim().max(1000).optional().default(''),
  estimatedMonthlySaving: savingAmountSchema,
  status: z.enum(SAVING_STATUSES).optional().default('open'),
});

export const updateSavingSchema = z
  .object({
    project: z
      .preprocess(
        (val) => (val === '' ? null : val),
        z.string().regex(OBJECT_ID_REGEX, 'Invalid project ID').nullable()
      )
      .optional(),
    title: z.string().trim().min(1, 'Title cannot be empty').max(150).optional(),
    description: z.string().trim().max(1000).optional(),
    estimatedMonthlySaving: savingAmountSchema.optional(),
    status: z.enum(SAVING_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
