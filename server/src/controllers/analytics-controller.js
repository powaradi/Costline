import * as analyticsService from '../services/analytics.js';

export async function getSummary(req, res) {
  const summary = await analyticsService.getSummary(req.user.workspace, req.query.month);
  res.status(200).json({ data: summary });
}

export async function getTrend(req, res) {
  const trend = await analyticsService.getTrend(req.user.workspace, req.query);
  res.status(200).json({ data: trend });
}

export async function getBreakdown(req, res) {
  const breakdown = await analyticsService.getBreakdown(req.user.workspace, req.query);
  res.status(200).json({ data: breakdown });
}

export async function getTopDrivers(req, res) {
  const drivers = await analyticsService.getTopDrivers(req.user.workspace, req.query);
  res.status(200).json({ data: drivers });
}
