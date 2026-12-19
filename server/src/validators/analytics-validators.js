import { z } from 'zod';
import { getCurrentUtcMonth, parseUtcDate } from '../utils/date.js';

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);

const monthOptionalSchema = z
  .preprocess(
    emptyToUndefined,
    z.string().trim().regex(MONTH_REGEX, 'Month must be in YYYY-MM format').optional()
  )
  .transform((m) => m || getCurrentUtcMonth());

const filterDateSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const parsed = parseUtcDate(val);
    if (!parsed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Date must be a valid YYYY-MM-DD date',
      });
      return z.NEVER;
    }
    return parsed;
  });

export const summaryQuerySchema = z.object({
  month: monthOptionalSchema,
});

export const trendQuerySchema = z.object({
  months: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(24).default(6)),
  month: monthOptionalSchema,
});

export const breakdownQuerySchema = z.object({
  by: z.preprocess(
    emptyToUndefined,
    z.enum(['provider', 'service', 'project', 'environment']).default('provider')
  ),
  from: z.preprocess(emptyToUndefined, filterDateSchema.optional()),
  to: z.preprocess(emptyToUndefined, filterDateSchema.optional()),
});

export const topDriversQuerySchema = z.object({
  month: monthOptionalSchema,
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).default(5)),
});

export const monthlyReportQuerySchema = z.object({
  month: monthOptionalSchema,
});
