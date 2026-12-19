import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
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

projectSchema.index({ workspace: 1, name: 1 }, { unique: true });

export const Project = mongoose.model('Project', projectSchema);
