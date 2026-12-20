import { apiClient } from './client';

export async function fetchAnalyticsSummary(month) {
  const res = await apiClient.get('/analytics/summary', {
    params: month ? { month } : undefined,
  });
  return res.data?.data;
}

export async function fetchAnalyticsTrend({ months = 6, month } = {}) {
  const res = await apiClient.get('/analytics/trend', {
    params: { months, ...(month ? { month } : {}) },
  });
  return res.data?.data ?? { monthly: [], daily: [] };
}

export async function fetchAnalyticsBreakdown({ by = 'provider', from, to } = {}) {
  const params = { by };
  if (from) params.from = from;
  if (to) params.to = to;
  const res = await apiClient.get('/analytics/breakdown', { params });
  return res.data?.data ?? [];
}

export async function fetchAnalyticsTopDrivers({ month, limit = 5 } = {}) {
  const res = await apiClient.get('/analytics/top-drivers', {
    params: { limit, ...(month ? { month } : {}) },
  });
  return res.data?.data ?? [];
}
