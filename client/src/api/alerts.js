import { apiClient } from './client';

export async function fetchAlerts({ status, type, page = 1, limit = 50 } = {}) {
  const params = { page, limit };
  if (status) params.status = status;
  if (type) params.type = type;
  const res = await apiClient.get('/alerts', { params });
  return {
    items: res.data?.data ?? [],
    meta: res.data?.meta ?? { page, limit, total: 0, totalPages: 1 },
  };
}

export async function fetchOpenAlertsCount() {
  const res = await apiClient.get('/alerts/count');
  return res.data?.data?.count ?? 0;
}

export async function acknowledgeAlertById(id) {
  const res = await apiClient.patch(`/alerts/${id}/acknowledge`);
  return res.data?.data?.alert;
}
