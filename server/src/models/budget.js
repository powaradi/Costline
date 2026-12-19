import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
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
    month: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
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

budgetSchema.index({ workspace: 1, project: 1, month: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
