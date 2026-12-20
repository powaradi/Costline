import { apiClient } from './client';

export async function fetchSavings({ status, project, page = 1, limit = 100 } = {}) {
  const params = { page, limit };
  if (status) params.status = status;
  if (project) params.project = project;
  const res = await apiClient.get('/savings', { params });
  return {
    items: res.data?.data ?? [],
    meta: res.data?.meta ?? { page, limit, total: 0, totalPages: 1 },
  };
}

export async function fetchSavingsSummary() {
  const res = await apiClient.get('/savings/summary');
  return res.data?.data ?? { open: 0, inProgress: 0, done: 0, total: 0 };
}

export async function createSaving(payload) {
  const res = await apiClient.post('/savings', payload);
  return res.data?.data?.saving;
}

export async function updateSaving(id, payload) {
  const res = await apiClient.put(`/savings/${id}`, payload);
  return res.data?.data?.saving;
}

export async function deleteSaving(id) {
  const res = await apiClient.delete(`/savings/${id}`);
  return res.data?.data;
}
