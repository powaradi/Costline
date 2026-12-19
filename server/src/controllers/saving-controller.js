import * as savingService from '../services/saving-service.js';

export async function listSavings(req, res) {
  const { items, meta } = await savingService.listSavings(req.user.workspace, req.query);
  res.status(200).json({ data: items, meta });
}

export async function getSavingsSummary(req, res) {
  const summary = await savingService.getSavingsSummary(req.user.workspace);
  res.status(200).json({ data: summary });
}

export async function createSaving(req, res) {
  const saving = await savingService.createSaving(req.user.workspace, req.body);
  res.status(201).json({ data: { saving } });
}

export async function getSaving(req, res) {
  const saving = await savingService.getSavingById(req.user.workspace, req.params.id);
  res.status(200).json({ data: { saving } });
}

export async function updateSaving(req, res) {
  const saving = await savingService.updateSaving(req.user.workspace, req.params.id, req.body);
  res.status(200).json({ data: { saving } });
}

export async function deleteSaving(req, res) {
  await savingService.deleteSaving(req.user.workspace, req.params.id);
  res.status(200).json({ data: { message: 'Saving deleted successfully' } });
}
