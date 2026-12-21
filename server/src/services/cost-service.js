import mongoose from 'mongoose';
import Papa from 'papaparse';
import { CostEntry } from '../models/cost-entry.js';
import { Project } from '../models/project.js';
import { AppError } from '../utils/app-error.js';
import { formatUtcDate } from '../utils/date.js';
import { paiseToRupees } from '../utils/money.js';
import { buildPaginationMeta } from '../utils/pagination.js';
import { csvCostRowSchema } from '../validators/cost-validators.js';
import * as alertsService from './alerts-service.js';

const MAX_CSV_ROWS = 5000;
const REQUIRED_CSV_HEADERS = ['date', 'provider', 'service', 'project', 'environment', 'amount'];

const SORT_MAP = {
  date: { date: 1, createdAt: -1 },
  '-date': { date: -1, createdAt: -1 },
  amount: { amountPaise: 1, date: -1 },
  '-amount': { amountPaise: -1, date: -1 },
};

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatCostEntry(entry) {
  return {
    id: entry._id.toString(),
    workspace: entry.workspace.toString(),
    project:
      entry.project && entry.project._id
        ? { id: entry.project._id.toString(), name: entry.project.name }
        : entry.project.toString(),
    provider: entry.provider,
    service: entry.service,
    environment: entry.environment,
    date: formatUtcDate(entry.date),
    amount: paiseToRupees(entry.amountPaise),
    notes: entry.notes,
    source: entry.source,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

async function ensureWorkspaceProject(workspaceId, projectId) {
  const project = await Project.findOne({ _id: projectId, workspace: workspaceId }).lean();
  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }
  return project;
}

export async function listCosts(workspaceId, query) {
  const { from, to, project, provider, service, environment, q, sort, page, limit } = query;
  const skip = (page - 1) * limit;

  const filter = {
    workspace: new mongoose.Types.ObjectId(workspaceId),
  };

  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = new Date(to.getTime() + 86_399_999);
  }

  if (project) {
    filter.project = new mongoose.Types.ObjectId(project);
  }

  if (provider) {
    filter.provider = provider;
  }

  if (service) {
    filter.service = { $regex: `^${escapeRegex(service)}$`, $options: 'i' };
  }

  if (environment) {
    filter.environment = environment;
  }

  if (q) {
    const regex = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ service: regex }, { notes: regex }];
  }

  const sortSpec = SORT_MAP[sort] || SORT_MAP['-date'];

  const [items, aggRows] = await Promise.all([
    CostEntry.find(filter)
      .populate('project', 'name')
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .lean(),
    CostEntry.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          totalAmountPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);

  const total = aggRows[0]?.total || 0;
  const totalAmountPaise = aggRows[0]?.totalAmountPaise || 0;

  return {
    items: items.map(formatCostEntry),
    meta: {
      ...buildPaginationMeta({ page, limit, total }),
      totalAmount: paiseToRupees(totalAmountPaise),
    },
  };
}

export async function createCost(workspaceId, input) {
  await ensureWorkspaceProject(workspaceId, input.project);

  const created = await CostEntry.create({
    workspace: workspaceId,
    project: input.project,
    provider: input.provider,
    service: input.service,
    environment: input.environment,
    date: input.date,
    amountPaise: input.amount,
    notes: input.notes ?? '',
    source: 'manual',
  });

  await created.populate('project', 'name');
  await alertsService.evaluate(workspaceId);

  return formatCostEntry(created);
}

export async function getCostById(workspaceId, costId) {
  const entry = await CostEntry.findOne({ _id: costId, workspace: workspaceId })
    .populate('project', 'name')
    .lean();

  if (!entry) {
    throw new AppError(404, 'NOT_FOUND', 'Cost entry not found');
  }

  return formatCostEntry(entry);
}

export async function updateCost(workspaceId, costId, updates) {
  if (updates.project) {
    await ensureWorkspaceProject(workspaceId, updates.project);
  }

  const updateFields = {};
  if (updates.project !== undefined) updateFields.project = updates.project;
  if (updates.provider !== undefined) updateFields.provider = updates.provider;
  if (updates.service !== undefined) updateFields.service = updates.service;
  if (updates.environment !== undefined) updateFields.environment = updates.environment;
  if (updates.date !== undefined) updateFields.date = updates.date;
  if (updates.amount !== undefined) updateFields.amountPaise = updates.amount;
  if (updates.notes !== undefined) updateFields.notes = updates.notes;

  const updated = await CostEntry.findOneAndUpdate(
    { _id: costId, workspace: workspaceId },
    { $set: updateFields },
    { new: true, runValidators: true }
  )
    .populate('project', 'name')
    .lean();

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Cost entry not found');
  }

  await alertsService.evaluate(workspaceId);

  return formatCostEntry(updated);
}

export async function deleteCost(workspaceId, costId) {
  const deleted = await CostEntry.findOneAndDelete({ _id: costId, workspace: workspaceId });
  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Cost entry not found');
  }
}

export async function importCosts(workspaceId, fileBuffer, { dryRun, createMissingProjects }) {
  if (fileBuffer.includes(0)) {
    throw new AppError(400, 'INVALID_FILE_TYPE', 'Only UTF-8 text .csv files are allowed');
  }

  const csvText = fileBuffer.toString('utf8').replace(/^\uFEFF/, '');
  // Fast pre-guard before allocating parsed row objects for oversized newline-dense files
  let newlineCount = 0;
  for (let idx = 0; idx < csvText.length; idx += 1) {
    if (csvText.charCodeAt(idx) === 10) {
      newlineCount += 1;
      if (newlineCount > MAX_CSV_ROWS * 4) {
        throw new AppError(
          400,
          'TOO_MANY_ROWS',
          `CSV exceeds the maximum limit of ${MAX_CSV_ROWS} rows`
        );
      }
    }
  }

  const parsed = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: false,
    transformHeader: (header) => header.trim().toLowerCase(),
  });

  // Broken quoting can consume subsequent rows, so reject the whole file.
  const quoteError = parsed.errors.find((error) => error.type === 'Quotes');
  if (quoteError) {
    throw new AppError(400, 'INVALID_CSV_QUOTES', quoteError.message);
  }

  const headers = parsed.meta?.fields || [];
  const missingHeaders = REQUIRED_CSV_HEADERS.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new AppError(
      400,
      'INVALID_CSV_HEADERS',
      `Missing required CSV headers: ${missingHeaders.join(', ')}`,
      { missingHeaders }
    );
  }

  const existingProjects = await Project.find({ workspace: workspaceId }).lean();
  const projectMap = new Map(existingProjects.map((p) => [p.name, p._id]));

  const rows = parsed.data;
  const errors = [];
  const validRows = [];
  let totalRows = 0;
  let invalidCount = 0;

  for (let i = 0; i < rows.length; i += 1) {
    // Row 1 is the CSV header, so i = 0 corresponds to line 2 in the source file
    const rowNumber = i + 2;
    const rawRow = rows[i];

    const hasExtraColumns =
      Array.isArray(rawRow.__parsed_extra) && rawRow.__parsed_extra.length > 0;
    const isBlankLine =
      !hasExtraColumns &&
      Object.entries(rawRow)
        .filter(([key]) => key !== '__parsed_extra')
        .every(([, val]) => val == null || String(val).trim() === '');

    if (isBlankLine) {
      continue;
    }

    totalRows += 1;
    if (totalRows > MAX_CSV_ROWS) {
      throw new AppError(
        400,
        'TOO_MANY_ROWS',
        `CSV exceeds the maximum limit of ${MAX_CSV_ROWS} rows`
      );
    }

    if (hasExtraColumns) {
      invalidCount += 1;
      errors.push({
        row: rowNumber,
        field: 'row',
        message: 'Row contains extra columns beyond the CSV headers',
      });
      continue;
    }

    const result = csvCostRowSchema.safeParse({
      date: rawRow.date ?? '',
      provider: rawRow.provider ?? '',
      service: rawRow.service ?? '',
      project: rawRow.project ?? '',
      environment: rawRow.environment ?? '',
      amount: rawRow.amount ?? '',
      notes: rawRow.notes ?? '',
    });

    if (!result.success) {
      invalidCount += 1;
      for (const issue of result.error.issues) {
        errors.push({
          row: rowNumber,
          field: issue.path.join('.') || 'row',
          message: issue.message,
        });
      }
      continue;
    }

    const rowData = result.data;
    if (!projectMap.has(rowData.project) && !createMissingProjects) {
      invalidCount += 1;
      errors.push({
        row: rowNumber,
        field: 'project',
        message: `Project "${rowData.project}" does not exist in workspace`,
      });
      continue;
    }

    validRows.push(rowData);
  }

  let imported = 0;
  if (!dryRun && validRows.length > 0) {
    if (createMissingProjects) {
      const missingNames = [...new Set(validRows.map((r) => r.project))].filter(
        (name) => !projectMap.has(name)
      );

      for (const name of missingNames) {
        const projectDoc = await Project.findOneAndUpdate(
          { workspace: workspaceId, name },
          { $setOnInsert: { workspace: workspaceId, name, description: '' } },
          { upsert: true, new: true }
        ).lean();
        projectMap.set(name, projectDoc._id);
      }
    }

    const docs = validRows.map((row) => ({
      workspace: workspaceId,
      project: projectMap.get(row.project),
      provider: row.provider,
      service: row.service,
      environment: row.environment,
      date: row.date,
      amountPaise: row.amount,
      notes: row.notes,
      source: 'csv',
    }));

    const inserted = await CostEntry.insertMany(docs, { ordered: false });
    imported = inserted.length;
    await alertsService.evaluate(workspaceId);
  }

  return {
    totalRows,
    valid: validRows.length,
    invalid: invalidCount,
    imported,
    errors,
  };
}

export function getImportTemplateCsv() {
  return [
    'date,provider,service,project,environment,amount,notes',
    '2026-12-01,AWS,EC2,Core API,prod,1450.50,Web cluster instances',
    '2026-12-02,GCP,Cloud Run,Analytics,staging,320.00,Staging worker',
    '2026-12-03,Azure,Blob Storage,Core API,dev,85.25,Artifact backups',
  ].join('\n');
}
