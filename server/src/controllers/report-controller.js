import * as reportService from '../services/report-service.js';

export async function downloadMonthlyCsv(req, res) {
  const { month } = req.query;
  await reportService.streamMonthlyCsv(req.user.workspace, month, res, () => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="costline-report-${month}.csv"`);
  });
}
