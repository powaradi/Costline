import mongoose from 'mongoose';

export const SAVING_STATUSES = ['open', 'in_progress', 'done'];

const savingSchema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    estimatedMonthlySavingPaise: {
      type: Number,
      required: true,
      min: 0,
      max: Number.MAX_SAFE_INTEGER,
      validate: {
        validator: Number.isInteger,
        message: 'estimatedMonthlySavingPaise must be an integer',
      },
    },
    status: {
      type: String,
      enum: SAVING_STATUSES,
      default: 'open',
      required: true,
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

export const Saving = mongoose.model('Saving', savingSchema);
