import * as costService from '../services/cost-service.js';
import { AppError } from '../utils/app-error.js';

export async function listCosts(req, res) {
  const { items, meta } = await costService.listCosts(req.user.workspace, req.query);
  res.status(200).json({ data: items, meta });
}

export async function createCost(req, res) {
  const cost = await costService.createCost(req.user.workspace, req.body);
  res.status(201).json({ data: { cost } });
}

export async function getCost(req, res) {
  const cost = await costService.getCostById(req.user.workspace, req.params.id);
  res.status(200).json({ data: { cost } });
}

export async function updateCost(req, res) {
  const cost = await costService.updateCost(req.user.workspace, req.params.id, req.body);
  res.status(200).json({ data: { cost } });
}

export async function deleteCost(req, res) {
  await costService.deleteCost(req.user.workspace, req.params.id);
  res.status(200).json({ data: { message: 'Cost entry deleted successfully' } });
}

export function requireAdminForMissingProjects(req, _res, next) {
  if (req.query.createMissingProjects && req.user.role !== 'admin') {
    return next(
      new AppError(403, 'FORBIDDEN', 'Only admins can create missing projects during CSV import')
    );
  }
  return next();
}

export async function importCosts(req, res) {
  if (!req.file) {
    throw new AppError(400, 'MISSING_FILE', 'CSV file is required in field "file"');
  }

  const { dryRun, createMissingProjects } = req.query;
  const report = await costService.importCosts(req.user.workspace, req.file.buffer, {
    dryRun,
    createMissingProjects,
  });

  res.status(200).json({ data: report });
}

export function getImportTemplate(_req, res) {
  const csv = costService.getImportTemplateCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="costline-import-template.csv"');
  res.status(200).send(csv);
}
