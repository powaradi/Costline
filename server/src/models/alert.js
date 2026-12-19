import mongoose from 'mongoose';

export const ALERT_TYPES = ['budget_80', 'budget_100', 'spike'];
export const ALERT_SEVERITIES = ['warning', 'critical'];
export const ALERT_STATUSES = ['open', 'acknowledged'];

const alertSchema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    type: {
      type: String,
      enum: ALERT_TYPES,
      required: true,
    },
    severity: {
      type: String,
      enum: ALERT_SEVERITIES,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    month: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    // Explicitly null for monthly budget alerts so the unique compound index deduplicates them
    day: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ALERT_STATUSES,
      default: 'open',
      required: true,
    },
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    source: {
      type: String,
      enum: ['manual', 'demo'],
      default: 'manual',
    },
  },
  {
    timestamps: true,
  }
);

alertSchema.index({ workspace: 1, project: 1, type: 1, month: 1, day: 1 }, { unique: true });

export const Alert = mongoose.model('Alert', alertSchema);
