import * as reportService from '../services/report-service.js';

export async function downloadMonthlyCsv(req, res) {
  const { month } = req.query;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="costline-report-${month}.csv"`);
  await reportService.streamMonthlyCsv(req.user.workspace, month, res);
}
