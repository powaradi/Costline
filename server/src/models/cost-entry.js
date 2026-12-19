import mongoose from 'mongoose';

export const PROVIDERS = ['AWS', 'GCP', 'Azure', 'Other'];
export const ENVIRONMENTS = ['prod', 'staging', 'dev'];
export const COST_SOURCES = ['manual', 'csv', 'demo'];

const costEntrySchema = new mongoose.Schema(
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
    provider: {
      type: String,
      enum: PROVIDERS,
      required: true,
    },
    service: {
      type: String,
      required: true,
      trim: true,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
      max: Number.MAX_SAFE_INTEGER,
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer',
      },
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    source: {
      type: String,
      enum: COST_SOURCES,
      default: 'manual',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

costEntrySchema.index({ workspace: 1, date: 1 });
costEntrySchema.index({ workspace: 1, project: 1, date: 1 });

export const CostEntry = mongoose.model('CostEntry', costEntrySchema);
