import mongoose from 'mongoose';
import { Budget } from '../models/budget.js';
import { CostEntry } from '../models/cost-entry.js';
import { Project } from '../models/project.js';
import {
  getCurrentUtcMonth,
  getLastNMonths,
  getPreviousMonth,
  parseMonthRange,
} from '../utils/date.js';
import { burnStatus, forecast } from '../utils/finance.js';
import { paiseToRupees } from '../utils/money.js';

export async function getSummary(workspaceId, month) {
  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  const range = parseMonthRange(month);
  const currentUtcMonth = getCurrentUtcMonth();
  const prevMonth = getPreviousMonth(month);
  const prevRange = parseMonthRange(prevMonth);

  let daysElapsed = range.daysInMonth;
  let currentPeriodEnd = range.end;
  let prevPeriodEnd = prevRange.end;

  if (month === currentUtcMonth) {
    daysElapsed = new Date().getUTCDate();
    currentPeriodEnd = new Date(
      Date.UTC(range.year, range.month - 1, daysElapsed, 23, 59, 59, 999)
    );
    const prevDays = Math.min(daysElapsed, prevRange.daysInMonth);
    prevPeriodEnd = new Date(
      Date.UTC(prevRange.year, prevRange.month - 1, prevDays, 23, 59, 59, 999)
    );
  } else if (month > currentUtcMonth) {
    daysElapsed = 0;
  }

  const [currentByProject, prevAgg, budgetAgg] = await Promise.all([
    CostEntry.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          date: { $gte: range.start, $lte: currentPeriodEnd },
        },
      },
      {
        $group: {
          _id: '$project',
          totalPaise: { $sum: '$amountPaise' },
        },
      },
      { $sort: { totalPaise: -1 } },
    ]),
    CostEntry.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          date: { $gte: prevRange.start, $lte: prevPeriodEnd },
        },
      },
      {
        $group: {
          _id: null,
          totalPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
    Budget.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          month,
        },
      },
      // Older project deletions may have left budgets behind.
      {
        $lookup: {
          from: Project.collection.name,
          localField: 'project',
          foreignField: '_id',
          as: 'budgetProject',
        },
      },
      { $match: { 'budgetProject.workspace': workspaceObjectId } },
      {
        $group: {
          _id: null,
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const monthToDatePaise = currentByProject.reduce((sum, item) => sum + item.totalPaise, 0);
  const prevPaise = prevAgg[0]?.totalPaise || 0;
  const totalBudgetPaise = budgetAgg[0]?.totalPaise || 0;
  const budgetCount = budgetAgg[0]?.count || 0;

  let topProject = null;
  if (currentByProject.length > 0) {
    const top = currentByProject[0];
    const projDoc = await Project.findOne({ _id: top._id, workspace: workspaceId })
      .select('name')
      .lean();
    topProject = {
      id: top._id.toString(),
      name: projDoc?.name || 'Unknown',
      amount: paiseToRupees(top.totalPaise),
    };
  }

  const monthToDate = paiseToRupees(monthToDatePaise);
  const previousMonthSamePeriod = paiseToRupees(prevPaise);
  const changePercent =
    prevPaise === 0
      ? monthToDatePaise > 0
        ? 100
        : 0
      : Number((((monthToDatePaise - prevPaise) / prevPaise) * 100).toFixed(2));

  const totalBudget = paiseToRupees(totalBudgetPaise);
  const burnPercent =
    budgetCount > 0 ? burnStatus(monthToDatePaise, totalBudgetPaise).burnPercent : 0;

  return {
    month,
    monthToDate,
    previousMonthSamePeriod,
    changePercent,
    forecast: forecast(monthToDate, daysElapsed, range.daysInMonth),
    totalBudget,
    burnPercent,
    topProject,
  };
}

export async function getTrend(workspaceId, { months, month }) {
  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  const monthList = getLastNMonths(month, months);
  const firstRange = parseMonthRange(monthList[0]);
  const selectedRange = parseMonthRange(month);

  const [monthlyRows, dailyRows] = await Promise.all([
    CostEntry.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          date: { $gte: firstRange.start, $lte: selectedRange.end },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } },
          totalPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
    CostEntry.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          date: { $gte: selectedRange.start, $lte: selectedRange.end },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone: 'UTC' } },
          totalPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);

  const monthlyMap = new Map(monthlyRows.map((r) => [r._id, r.totalPaise]));
  const dailyMap = new Map(dailyRows.map((r) => [r._id, r.totalPaise]));

  const monthly = monthList.map((m) => ({
    month: m,
    totalAmount: paiseToRupees(monthlyMap.get(m) || 0),
  }));

  const daily = [];
  for (let day = 1; day <= selectedRange.daysInMonth; day += 1) {
    const dayStr = `${month}-${String(day).padStart(2, '0')}`;
    daily.push({
      date: dayStr,
      totalAmount: paiseToRupees(dailyMap.get(dayStr) || 0),
    });
  }

  return { monthly, daily };
}

export async function getBreakdown(workspaceId, { by, from, to }) {
  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  const match = { workspace: workspaceObjectId };

  if (from || to) {
    match.date = {};
    if (from) match.date.$gte = from;
    if (to) match.date.$lte = new Date(to.getTime() + 86_399_999);
  }

  const rows = await CostEntry.aggregate([
    { $match: match },
    {
      $group: {
        _id: `$${by}`,
        totalPaise: { $sum: '$amountPaise' },
      },
    },
    { $sort: { totalPaise: -1 } },
  ]);

  const grandTotalPaise = rows.reduce((sum, r) => sum + r.totalPaise, 0);

  let projectNames = new Map();
  if (by === 'project' && rows.length > 0) {
    const projectIds = rows.map((r) => r._id);
    const projects = await Project.find({
      _id: { $in: projectIds },
      workspace: workspaceId,
    })
      .select('name')
      .lean();
    projectNames = new Map(projects.map((p) => [p._id.toString(), p.name]));
  }

  return rows.map((row) => {
    const key = by === 'project' ? row._id.toString() : row._id;
    const label = by === 'project' ? projectNames.get(key) || 'Unknown' : row._id;
    const percent =
      grandTotalPaise > 0 ? Number(((row.totalPaise / grandTotalPaise) * 100).toFixed(2)) : 0;

    return {
      key,
      label,
      totalAmount: paiseToRupees(row.totalPaise),
      percent,
    };
  });
}

export async function getTopDrivers(workspaceId, { month, limit }) {
  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  const currentRange = parseMonthRange(month);
  const prevRange = parseMonthRange(getPreviousMonth(month));

  const [currentRows, prevRows] = await Promise.all([
    CostEntry.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          date: { $gte: currentRange.start, $lte: currentRange.end },
        },
      },
      {
        $group: {
          _id: {
            provider: '$provider',
            service: '$service',
            project: '$project',
          },
          totalPaise: { $sum: '$amountPaise' },
        },
      },
      { $sort: { totalPaise: -1 } },
      { $limit: limit },
    ]),
    CostEntry.aggregate([
      {
        $match: {
          workspace: workspaceObjectId,
          date: { $gte: prevRange.start, $lte: prevRange.end },
        },
      },
      {
        $group: {
          _id: {
            provider: '$provider',
            service: '$service',
            project: '$project',
          },
          totalPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);

  const prevMap = new Map(
    prevRows.map((r) => [
      `${r._id.provider}|${r._id.service}|${r._id.project.toString()}`,
      r.totalPaise,
    ])
  );

  const projectIds = [...new Set(currentRows.map((r) => r._id.project))];
  const projects =
    projectIds.length > 0
      ? await Project.find({ _id: { $in: projectIds }, workspace: workspaceId })
          .select('name')
          .lean()
      : [];
  const projectMap = new Map(projects.map((p) => [p._id.toString(), p.name]));

  return currentRows.map((row) => {
    const projectId = row._id.project.toString();
    const key = `${row._id.provider}|${row._id.service}|${projectId}`;
    const prevPaise = prevMap.get(key) || 0;
    const changePercent =
      prevPaise === 0
        ? row.totalPaise > 0
          ? 100
          : 0
        : Number((((row.totalPaise - prevPaise) / prevPaise) * 100).toFixed(2));

    return {
      provider: row._id.provider,
      service: row._id.service,
      project: {
        id: projectId,
        name: projectMap.get(projectId) || 'Unknown',
      },
      totalAmount: paiseToRupees(row.totalPaise),
      previousAmount: paiseToRupees(prevPaise),
      changePercent,
    };
  });
}
