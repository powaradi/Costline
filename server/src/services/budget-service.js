import mongoose from 'mongoose';
import { Budget } from '../models/budget.js';
import { CostEntry } from '../models/cost-entry.js';
import { Project } from '../models/project.js';
import { AppError } from '../utils/app-error.js';
import { parseMonthRange } from '../utils/date.js';
import { burnStatus } from '../utils/finance.js';
import { paiseToRupees } from '../utils/money.js';
import * as alertsService from './alerts-service.js';

function formatBudget(budget) {
  return {
    id: budget._id.toString(),
    workspace: budget.workspace.toString(),
    project:
      budget.project && budget.project._id
        ? { id: budget.project._id.toString(), name: budget.project.name }
        : budget.project.toString(),
    month: budget.month,
    amount: paiseToRupees(budget.amountPaise),
    createdAt: budget.createdAt,
    updatedAt: budget.updatedAt,
  };
}

export async function listBudgetsForMonth(workspaceId, month) {
  const range = parseMonthRange(month);
  if (!range) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Month must be in YYYY-MM format');
  }

  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);

  const [projects, budgets, spendRows] = await Promise.all([
    Project.find({ workspace: workspaceId }).sort({ name: 1 }).lean(),
    Budget.find({ workspace: workspaceId, month }).lean(),
    CostEntry.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          date: { $gte: range.start, $lte: range.end },
        },
      },
      {
        $group: {
          _id: '$project',
          spentPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);

  const budgetMap = new Map(budgets.map((b) => [b.project.toString(), b]));
  const spentMap = new Map(spendRows.map((row) => [row._id.toString(), row.spentPaise]));

  return projects.map((project) => {
    const projectId = project._id.toString();
    const budgetDoc = budgetMap.get(projectId);
    const spentPaise = spentMap.get(projectId) || 0;
    const budgetPaise = budgetDoc ? budgetDoc.amountPaise : null;

    const { burnPercent, status } =
      budgetPaise !== null ? burnStatus(spentPaise, budgetPaise) : { burnPercent: 0, status: 'ok' };

    return {
      id: budgetDoc ? budgetDoc._id.toString() : null,
      project: {
        id: projectId,
        name: project.name,
        description: project.description,
      },
      month,
      budget: budgetPaise !== null ? paiseToRupees(budgetPaise) : null,
      spent: paiseToRupees(spentPaise),
      burnPercent,
      status,
    };
  });
}

export async function upsertBudget(workspaceId, { project, month, amount }) {
  const projectDoc = await Project.findOne({ _id: project, workspace: workspaceId }).lean();
  if (!projectDoc) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }

  const budget = await Budget.findOneAndUpdate(
    { workspace: workspaceId, project, month },
    { $set: { amountPaise: amount, source: 'manual' } },
    { upsert: true, new: true, runValidators: true }
  )
    .populate('project', 'name')
    .lean();

  await alertsService.evaluate(workspaceId);

  return formatBudget(budget);
}

export async function deleteBudget(workspaceId, budgetId) {
  const deleted = await Budget.findOneAndDelete({ _id: budgetId, workspace: workspaceId });
  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Budget not found');
  }
}
