import * as budgetService from '../services/budget-service.js';

export async function listBudgets(req, res) {
  const items = await budgetService.listBudgetsForMonth(req.user.workspace, req.query.month);
  res.status(200).json({ data: items });
}

export async function upsertBudget(req, res) {
  const budget = await budgetService.upsertBudget(req.user.workspace, req.body);
  res.status(200).json({ data: { budget } });
}

export async function deleteBudget(req, res) {
  await budgetService.deleteBudget(req.user.workspace, req.params.id);
  res.status(200).json({ data: { message: 'Budget deleted successfully' } });
}
