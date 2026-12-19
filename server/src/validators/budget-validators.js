import { z } from 'zod';
import { getCurrentUtcMonth } from '../utils/date.js';
import { rupeesToPaise } from '../utils/money.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);

export const monthSchema = z.string().trim().regex(MONTH_REGEX, 'Month must be in YYYY-MM format');

export const listBudgetsQuerySchema = z.object({
  month: z
    .preprocess(emptyToUndefined, monthSchema.optional())
    .transform((m) => m || getCurrentUtcMonth()),
});

export const upsertBudgetSchema = z.object({
  project: z.string().regex(OBJECT_ID_REGEX, 'Invalid project ID'),
  month: monthSchema,
  amount: z.union([z.number(), z.string()]).transform((val, ctx) => {
    try {
      return rupeesToPaise(val);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err.message,
      });
      return z.NEVER;
    }
  }),
});
