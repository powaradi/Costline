import { z } from 'zod';
import { rupeesToPaise } from '../utils/money.js';

export const updateWorkspaceSettingsSchema = z
  .object({
    spikeAlertMultiplier: z
      .number({ invalid_type_error: 'spikeAlertMultiplier must be a number' })
      .finite('spikeAlertMultiplier must be a finite number')
      .min(1, 'spikeAlertMultiplier must be at least 1')
      .max(20, 'spikeAlertMultiplier cannot exceed 20')
      .optional(),
    spikeAlertMinimumAmount: z
      .number({ invalid_type_error: 'spikeAlertMinimumAmount must be a number' })
      .finite('spikeAlertMinimumAmount must be a finite number')
      .min(0, 'spikeAlertMinimumAmount cannot be negative')
      .transform((val, ctx) => {
        try {
          return rupeesToPaise(val);
        } catch (err) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: err.message,
          });
          return z.NEVER;
        }
      })
      .optional(),
  })
  .refine(
    (data) => data.spikeAlertMultiplier !== undefined || data.spikeAlertMinimumAmount !== undefined,
    {
      message:
        'At least one field (spikeAlertMultiplier or spikeAlertMinimumAmount) must be provided',
    }
  );
