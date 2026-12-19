import { z } from 'zod';
import { isNotAfterTomorrowUtc, parseUtcDate } from '../utils/date.js';
import { rupeesToPaise } from '../utils/money.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const PROVIDER_MAP = {
  aws: 'AWS',
  gcp: 'GCP',
  azure: 'Azure',
  other: 'Other',
};

const ENVIRONMENT_MAP = {
  prod: 'prod',
  staging: 'staging',
  dev: 'dev',
};

export const providerSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const normalized = PROVIDER_MAP[val.toLowerCase()];
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provider must be one of AWS, GCP, Azure, Other',
      });
      return z.NEVER;
    }
    return normalized;
  });

export const environmentSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const normalized = ENVIRONMENT_MAP[val.toLowerCase()];
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Environment must be one of prod, staging, dev',
      });
      return z.NEVER;
    }
    return normalized;
  });

export const costDateSchema = z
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
    if (!isNotAfterTomorrowUtc(parsed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Date cannot be later than tomorrow',
      });
      return z.NEVER;
    }
    return parsed;
  });

export const amountSchema = z.union([z.number(), z.string()]).transform((val, ctx) => {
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

// Shared row/entry schema used by both manual cost entry and CSV import
export const costEntryCoreSchema = z.object({
  provider: providerSchema,
  service: z.string().trim().min(1, 'Service is required').max(100),
  environment: environmentSchema,
  date: costDateSchema,
  amount: amountSchema,
  notes: z.string().trim().max(500).optional().default(''),
});

export const createCostSchema = costEntryCoreSchema.extend({
  project: z.string().regex(OBJECT_ID_REGEX, 'Invalid project ID'),
});

export const csvCostRowSchema = costEntryCoreSchema.extend({
  project: z.string().trim().min(1, 'Project name is required').max(100),
});

export const updateCostSchema = z
  .object({
    project: z.string().regex(OBJECT_ID_REGEX, 'Invalid project ID').optional(),
    provider: providerSchema.optional(),
    service: z.string().trim().min(1, 'Service cannot be empty').max(100).optional(),
    environment: environmentSchema.optional(),
    date: costDateSchema.optional(),
    amount: amountSchema.optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const filterDateSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const parsed = parseUtcDate(val);
    if (!parsed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Filter date must be a valid YYYY-MM-DD date',
      });
      return z.NEVER;
    }
    return parsed;
  });

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);

export const listCostsQuerySchema = z.object({
  from: z.preprocess(emptyToUndefined, filterDateSchema.optional()),
  to: z.preprocess(emptyToUndefined, filterDateSchema.optional()),
  project: z.preprocess(
    emptyToUndefined,
    z.string().regex(OBJECT_ID_REGEX, 'Invalid project ID').optional()
  ),
  provider: z.preprocess(emptyToUndefined, providerSchema.optional()),
  service: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(100).optional()),
  environment: z.preprocess(emptyToUndefined, environmentSchema.optional()),
  q: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(100).optional()),
  sort: z.preprocess(
    emptyToUndefined,
    z.enum(['date', '-date', 'amount', '-amount']).default('-date')
  ),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(20)),
});

export const importCostsQuerySchema = z.object({
  dryRun: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  createMissingProjects: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
});
