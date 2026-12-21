import { once } from 'node:events';
import Papa from 'papaparse';
import { CostEntry } from '../models/cost-entry.js';
import { formatUtcDate, parseMonthRange } from '../utils/date.js';
import { paiseToRupees } from '../utils/money.js';
import * as analyticsService from './analytics.js';
import * as budgetService from './budget-service.js';

function sanitizeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  // Prefix leading spreadsheet formula characters to prevent CSV formula injection
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

async function writeChunk(writable, chunk) {
  if (writable.destroyed || writable.writableEnded) {
    return false;
  }
  const ok = writable.write(chunk);
  if (!ok) {
    await once(writable, 'drain');
  }
  return true;
}

export async function streamMonthlyCsv(workspaceId, month, writable, onBeforeStream) {
  const range = parseMonthRange(month);

  const [summary, projectBudgets] = await Promise.all([
    analyticsService.getSummary(workspaceId, month),
    budgetService.listBudgetsForMonth(workspaceId, month),
  ]);

  if (typeof onBeforeStream === 'function') {
    onBeforeStream();
  }

  const summaryBlock = Papa.unparse([
    ['Month', sanitizeCsvCell(summary.month)],
    ['Month-to-Date Spend (INR)', summary.monthToDate.toFixed(2)],
    ['Forecast (INR)', summary.forecast.toFixed(2)],
    ['Total Budget (INR)', summary.totalBudget.toFixed(2)],
    ['Budget Burn (%)', summary.burnPercent.toFixed(2)],
  ]);

  const projectRows = projectBudgets.map((item) => [
    sanitizeCsvCell(item.project.name),
    item.budget !== null ? item.budget.toFixed(2) : '',
    item.spent.toFixed(2),
    item.burnPercent.toFixed(2),
    sanitizeCsvCell(item.status),
  ]);
  const projectBlock = Papa.unparse({
    fields: ['Project', 'Budget (INR)', 'Spent (INR)', 'Burn (%)', 'Status'],
    data: projectRows,
  });

  const entriesHeader = 'date,provider,service,project,environment,amount,notes,source';
  const headerChunk = `${[summaryBlock, '', projectBlock, '', entriesHeader].join('\n')}\n`;

  if (!(await writeChunk(writable, headerChunk))) {
    return;
  }

  const cursor = CostEntry.find({
    workspace: workspaceId,
    date: { $gte: range.start, $lte: range.end },
  })
    .populate('project', 'name')
    .sort({ date: 1, createdAt: 1 })
    .lean()
    .cursor();

  try {
    for await (const entry of cursor) {
      const rowCsv = Papa.unparse(
        [
          [
            formatUtcDate(entry.date),
            sanitizeCsvCell(entry.provider),
            sanitizeCsvCell(entry.service),
            sanitizeCsvCell(entry.project?.name || 'Unknown'),
            sanitizeCsvCell(entry.environment),
            paiseToRupees(entry.amountPaise).toFixed(2),
            sanitizeCsvCell(entry.notes || ''),
            sanitizeCsvCell(entry.source),
          ],
        ],
        { header: false }
      );

      if (!(await writeChunk(writable, `${rowCsv}\n`))) {
        break;
      }
    }
  } finally {
    await cursor.close();
  }

  if (!writable.destroyed && !writable.writableEnded) {
    writable.end();
  }
}
