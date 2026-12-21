import mongoose from 'mongoose';
import { Alert } from '../models/alert.js';
import { Budget } from '../models/budget.js';
import { CostEntry } from '../models/cost-entry.js';
import { Project } from '../models/project.js';
import { Workspace } from '../models/workspace.js';
import { AppError } from '../utils/app-error.js';
import { formatUtcDate, parseMonthRange, parseUtcDate, shiftUtcDays } from '../utils/date.js';
import {
  burnStatus,
  detectSpike,
  SPIKE_DEFAULT_MINIMUM_AMOUNT_PAISE,
  SPIKE_DEFAULT_MULTIPLIER,
} from '../utils/finance.js';
import { paiseToRupees } from '../utils/money.js';
import { buildPaginationMeta } from '../utils/pagination.js';

function formatAlert(alert) {
  return {
    id: alert._id.toString(),
    workspace: alert.workspace.toString(),
    project:
      alert.project && alert.project._id
        ? { id: alert.project._id.toString(), name: alert.project.name }
        : alert.project?.toString() ?? null,
    type: alert.type,
    severity: alert.severity,
    message: alert.message,
    month: alert.month,
    day: alert.day ? formatUtcDate(alert.day) : null,
    status: alert.status,
    meta: alert.meta || {},
    createdAt: alert.createdAt,
    updatedAt: alert.updatedAt,
  };
}

async function createAlertIdempotent(payload) {
  try {
    return await Alert.create(payload);
  } catch (err) {
    // Unique index (workspace, project, type, month, day) prevents duplicate alerts
    if (err?.code === 11000) {
      return null;
    }
    throw err;
  }
}

async function evaluateBudgetAlerts(workspaceObjectId, workspaceId) {
  const budgets = await Budget.find({ workspace: workspaceId })
    .populate('project', 'name source')
    .lean();

  if (budgets.length === 0) {
    return;
  }

  const months = [...new Set(budgets.map((b) => b.month))];
  const monthRanges = months.map((m) => parseMonthRange(m)).filter(Boolean);
  if (monthRanges.length === 0) {
    return;
  }

  const monthlySpendRows = await CostEntry.aggregate([
    {
      $match: {
        workspace: workspaceObjectId,
        $or: monthRanges.map((r) => ({ date: { $gte: r.start, $lte: r.end } })),
      },
    },
    {
      $group: {
        _id: {
          project: '$project',
          month: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } },
        },
        spentPaise: { $sum: '$amountPaise' },
      },
    },
  ]);

  const spentMap = new Map(
    monthlySpendRows.map((row) => [
      `${row._id.project.toString()}:${row._id.month}`,
      row.spentPaise,
    ])
  );

  for (const budget of budgets) {
    if (!budget.project || budget.amountPaise <= 0) {
      continue;
    }

    const projectId = budget.project._id.toString();
    const projectName = budget.project.name;
    const spentPaise = spentMap.get(`${projectId}:${budget.month}`) || 0;
    const { burnPercent } = burnStatus(spentPaise, budget.amountPaise);
    const source = budget.source === 'demo' ? 'demo' : 'manual';

    const meta = {
      spent: paiseToRupees(spentPaise),
      budget: paiseToRupees(budget.amountPaise),
      burnPercent,
    };

    if (burnPercent >= 80) {
      await createAlertIdempotent({
        workspace: workspaceId,
        project: budget.project._id,
        type: 'budget_80',
        severity: 'warning',
        month: budget.month,
        day: null,
        status: 'open',
        message: `${projectName} reached ${burnPercent}% of its ${budget.month} budget`,
        meta,
        source,
      });
    }

    if (burnPercent >= 100) {
      await createAlertIdempotent({
        workspace: workspaceId,
        project: budget.project._id,
        type: 'budget_100',
        severity: 'critical',
        month: budget.month,
        day: null,
        status: 'open',
        message: `${projectName} exceeded 100% (${burnPercent}%) of its ${budget.month} budget`,
        meta,
        source,
      });
    }
  }
}

async function evaluateSpikeAlerts(workspaceObjectId, workspaceId) {
  const [workspace, projects, dailyRows] = await Promise.all([
    Workspace.findOne({ _id: workspaceId })
      .select('spikeAlertMultiplier spikeAlertMinimumAmountPaise')
      .lean(),
    Project.find({ workspace: workspaceId }).select('name source').lean(),
    CostEntry.aggregate([
      { $match: { workspace: workspaceObjectId } },
      {
        $group: {
          _id: {
            project: '$project',
            dayStr: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone: 'UTC' } },
          },
          dayTotalPaise: { $sum: '$amountPaise' },
          totalEntries: { $sum: 1 },
          demoEntries: {
            $sum: { $cond: [{ $eq: ['$source', 'demo'] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  if (dailyRows.length === 0) {
    return;
  }

  // Use ?? so an explicit 0 minimum amount is preserved instead of falling back to the default
  const multiplier = workspace?.spikeAlertMultiplier ?? SPIKE_DEFAULT_MULTIPLIER;
  const minAmountPaise =
    workspace?.spikeAlertMinimumAmountPaise ?? SPIKE_DEFAULT_MINIMUM_AMOUNT_PAISE;
  const thresholdRupees = paiseToRupees(minAmountPaise);

  const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));
  const dailyTotalsMap = new Map(
    dailyRows.map((row) => [`${row._id.project.toString()}:${row._id.dayStr}`, row.dayTotalPaise])
  );

  for (const row of dailyRows) {
    if (row.dayTotalPaise <= minAmountPaise) {
      continue;
    }

    const projectId = row._id.project.toString();
    const dayStr = row._id.dayStr;
    const dayDate = parseUtcDate(dayStr);
    if (!dayDate) {
      continue;
    }

    let previous7DaysTotalPaise = 0;
    for (let offset = 1; offset <= 7; offset += 1) {
      const prevDayStr = formatUtcDate(shiftUtcDays(dayDate, -offset));
      previous7DaysTotalPaise += dailyTotalsMap.get(`${projectId}:${prevDayStr}`) || 0;
    }

    if (!detectSpike(row.dayTotalPaise, previous7DaysTotalPaise, multiplier, minAmountPaise)) {
      continue;
    }

    const projectInfo = projectMap.get(projectId);
    const projectName = projectInfo?.name || 'Project';
    const prevAvgPaise = Math.round(previous7DaysTotalPaise / 7);
    const dayTotalRupees = paiseToRupees(row.dayTotalPaise);
    const prevAvgRupees = paiseToRupees(prevAvgPaise);
    const source = row.demoEntries === row.totalEntries ? 'demo' : 'manual';

    await createAlertIdempotent({
      workspace: workspaceId,
      project: row._id.project,
      type: 'spike',
      severity: 'critical',
      month: dayStr.slice(0, 7),
      day: dayDate,
      status: 'open',
      message: `Daily cost spike on ${projectName} on ${dayStr}: ₹${dayTotalRupees.toFixed(2)} vs 7-day avg ₹${prevAvgRupees.toFixed(2)}`,
      meta: {
        dayTotal: dayTotalRupees,
        previous7DayAverage: prevAvgRupees,
        threshold: thresholdRupees,
        multiplier,
      },
      source,
    });
  }
}

export async function evaluate(workspaceId) {
  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  await evaluateBudgetAlerts(workspaceObjectId, workspaceId);
  await evaluateSpikeAlerts(workspaceObjectId, workspaceId);
}

export async function listAlerts(workspaceId, { status, type, page, limit }) {
  const skip = (page - 1) * limit;
  const filter = { workspace: workspaceId };
  if (status) filter.status = status;
  if (type) filter.type = type;

  const [alerts, total] = await Promise.all([
    Alert.find(filter)
      .populate({ path: 'project', select: 'name', match: { workspace: workspaceId } })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Alert.countDocuments(filter),
  ]);

  return {
    items: alerts.map(formatAlert),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getOpenAlertsCount(workspaceId) {
  return Alert.countDocuments({ workspace: workspaceId, status: 'open' });
}

export async function acknowledgeAlert(workspaceId, alertId) {
  const alert = await Alert.findOneAndUpdate(
    { _id: alertId, workspace: workspaceId },
    { $set: { status: 'acknowledged' } },
    { new: true }
  )
    .populate({ path: 'project', select: 'name', match: { workspace: workspaceId } })
    .lean();

  if (!alert) {
    throw new AppError(404, 'NOT_FOUND', 'Alert not found');
  }

  return formatAlert(alert);
}
