import mongoose from 'mongoose';
import { Project } from '../models/project.js';
import { Saving } from '../models/saving.js';
import { AppError } from '../utils/app-error.js';
import { paiseToRupees } from '../utils/money.js';
import { buildPaginationMeta } from '../utils/pagination.js';

function formatSaving(saving) {
  return {
    id: saving._id.toString(),
    workspace: saving.workspace.toString(),
    project:
      saving.project && saving.project._id
        ? { id: saving.project._id.toString(), name: saving.project.name }
        : saving.project
          ? saving.project.toString()
          : null,
    title: saving.title,
    description: saving.description,
    estimatedMonthlySaving: paiseToRupees(saving.estimatedMonthlySavingPaise),
    status: saving.status,
    createdAt: saving.createdAt,
    updatedAt: saving.updatedAt,
  };
}

async function ensureOptionalWorkspaceProject(workspaceId, projectId) {
  if (!projectId) {
    return;
  }
  const project = await Project.findOne({ _id: projectId, workspace: workspaceId }).lean();
  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }
}

export async function listSavings(workspaceId, { status, project, page, limit }) {
  const skip = (page - 1) * limit;
  const filter = { workspace: workspaceId };
  if (status) filter.status = status;
  if (project) filter.project = project;

  const [items, total] = await Promise.all([
    Saving.find(filter)
      .populate('project', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Saving.countDocuments(filter),
  ]);

  return {
    items: items.map(formatSaving),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getSavingsSummary(workspaceId) {
  const rows = await Saving.aggregate([
    { $match: { workspace: new mongoose.Types.ObjectId(workspaceId) } },
    {
      $group: {
        _id: '$status',
        totalPaise: { $sum: '$estimatedMonthlySavingPaise' },
      },
    },
  ]);

  const byStatus = new Map(rows.map((r) => [r._id, r.totalPaise]));
  const openPaise = byStatus.get('open') || 0;
  const inProgressPaise = byStatus.get('in_progress') || 0;
  const donePaise = byStatus.get('done') || 0;

  return {
    open: paiseToRupees(openPaise),
    inProgress: paiseToRupees(inProgressPaise),
    done: paiseToRupees(donePaise),
    total: paiseToRupees(openPaise + inProgressPaise + donePaise),
  };
}

export async function createSaving(workspaceId, input) {
  await ensureOptionalWorkspaceProject(workspaceId, input.project);

  const created = await Saving.create({
    workspace: workspaceId,
    project: input.project ?? null,
    title: input.title,
    description: input.description ?? '',
    estimatedMonthlySavingPaise: input.estimatedMonthlySaving,
    status: input.status ?? 'open',
    source: 'manual',
  });

  await created.populate('project', 'name');
  return formatSaving(created);
}

export async function getSavingById(workspaceId, savingId) {
  const saving = await Saving.findOne({ _id: savingId, workspace: workspaceId })
    .populate('project', 'name')
    .lean();

  if (!saving) {
    throw new AppError(404, 'NOT_FOUND', 'Saving item not found');
  }

  return formatSaving(saving);
}

export async function updateSaving(workspaceId, savingId, updates) {
  if (updates.project !== undefined) {
    await ensureOptionalWorkspaceProject(workspaceId, updates.project);
  }

  const updateFields = {};
  if (updates.project !== undefined) updateFields.project = updates.project;
  if (updates.title !== undefined) updateFields.title = updates.title;
  if (updates.description !== undefined) updateFields.description = updates.description;
  if (updates.estimatedMonthlySaving !== undefined) {
    updateFields.estimatedMonthlySavingPaise = updates.estimatedMonthlySaving;
  }
  if (updates.status !== undefined) updateFields.status = updates.status;

  const updated = await Saving.findOneAndUpdate(
    { _id: savingId, workspace: workspaceId },
    { $set: updateFields },
    { new: true, runValidators: true }
  )
    .populate('project', 'name')
    .lean();

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Saving item not found');
  }

  return formatSaving(updated);
}

export async function deleteSaving(workspaceId, savingId) {
  const deleted = await Saving.findOneAndDelete({ _id: savingId, workspace: workspaceId });
  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Saving item not found');
  }
}
