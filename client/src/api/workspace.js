import { apiClient } from './client';

export async function downloadMonthlyReportCsv(month) {
  const res = await apiClient.get('/reports/monthly.csv', {
    params: month ? { month } : undefined,
    responseType: 'blob',
  });
  return res.data;
}

export async function fetchUsers({ page = 1, limit = 100 } = {}) {
  const res = await apiClient.get('/users', { params: { page, limit } });
  return {
    items: res.data?.data ?? [],
    meta: res.data?.meta ?? { page, limit, total: 0, totalPages: 1 },
  };
}

export async function createUser(payload) {
  const res = await apiClient.post('/users', payload);
  return res.data?.data;
}

export async function deleteUser(id) {
  const res = await apiClient.delete(`/users/${id}`);
  return res.data?.data;
}

export async function fetchWorkspaceSettings() {
  const res = await apiClient.get('/workspace/settings');
  return res.data?.data;
}

export async function updateWorkspaceSettings(payload) {
  const res = await apiClient.patch('/workspace/settings', payload);
  return res.data?.data;
}

export async function seedDemoData() {
  const res = await apiClient.post('/demo/seed');
  return res.data?.data;
}

export async function resetDemoDataApi() {
  const res = await apiClient.delete('/demo/reset');
  return res.data?.data;
}
