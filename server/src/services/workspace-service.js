import { Workspace } from '../models/workspace.js';
import { AppError } from '../utils/app-error.js';
import { SPIKE_DEFAULT_MINIMUM_AMOUNT_PAISE, SPIKE_DEFAULT_MULTIPLIER } from '../utils/finance.js';
import { paiseToRupees } from '../utils/money.js';

function formatWorkspaceSettings(workspace) {
  const multiplier = workspace.spikeAlertMultiplier ?? SPIKE_DEFAULT_MULTIPLIER;
  const minimumAmountPaise =
    workspace.spikeAlertMinimumAmountPaise ?? SPIKE_DEFAULT_MINIMUM_AMOUNT_PAISE;

  return {
    spikeAlertMultiplier: multiplier,
    spikeAlertMinimumAmount: paiseToRupees(minimumAmountPaise),
  };
}

export async function getWorkspaceSettings(workspaceId) {
  const workspace = await Workspace.findOne({ _id: workspaceId })
    .select('spikeAlertMultiplier spikeAlertMinimumAmountPaise')
    .lean();

  if (!workspace) {
    throw new AppError(404, 'NOT_FOUND', 'Workspace not found');
  }

  return formatWorkspaceSettings(workspace);
}

export async function updateWorkspaceSettings(workspaceId, updates) {
  const updateFields = {};
  if (updates.spikeAlertMultiplier !== undefined) {
    updateFields.spikeAlertMultiplier = updates.spikeAlertMultiplier;
  }
  if (updates.spikeAlertMinimumAmount !== undefined) {
    updateFields.spikeAlertMinimumAmountPaise = updates.spikeAlertMinimumAmount;
  }

  const workspace = await Workspace.findOneAndUpdate(
    { _id: workspaceId },
    { $set: updateFields },
    { new: true, runValidators: true }
  )
    .select('spikeAlertMultiplier spikeAlertMinimumAmountPaise')
    .lean();

  if (!workspace) {
    throw new AppError(404, 'NOT_FOUND', 'Workspace not found');
  }

  return formatWorkspaceSettings(workspace);
}
