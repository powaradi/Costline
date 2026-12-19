import * as alertsService from '../services/alerts-service.js';

export async function listAlerts(req, res) {
  const { items, meta } = await alertsService.listAlerts(req.user.workspace, req.query);
  res.status(200).json({ data: items, meta });
}

export async function getAlertsCount(req, res) {
  const count = await alertsService.getOpenAlertsCount(req.user.workspace);
  res.status(200).json({ data: { count } });
}

export async function acknowledgeAlert(req, res) {
  const alert = await alertsService.acknowledgeAlert(req.user.workspace, req.params.id);
  res.status(200).json({ data: { alert } });
}
