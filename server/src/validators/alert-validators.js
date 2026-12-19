import { z } from 'zod';
import { ALERT_STATUSES, ALERT_TYPES } from '../models/alert.js';

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);

export const listAlertsQuerySchema = z.object({
  status: z.preprocess(emptyToUndefined, z.enum(ALERT_STATUSES).optional()),
  type: z.preprocess(emptyToUndefined, z.enum(ALERT_TYPES).optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(20)),
});
