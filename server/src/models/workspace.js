import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
      required: true,
    },
    spikeAlertMultiplier: {
      type: Number,
      min: 1,
      max: 20,
      default: 2,
    },
    spikeAlertMinimumAmountPaise: {
      type: Number,
      min: 0,
      max: Number.MAX_SAFE_INTEGER,
      default: 184785,
      validate: {
        validator: Number.isInteger,
        message: 'spikeAlertMinimumAmountPaise must be an integer',
      },
    },
  },
  {
    timestamps: true,
  }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);
