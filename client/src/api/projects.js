import { apiClient } from './client';

export async function fetchProjects({ page = 1, limit = 100 } = {}) {
  const res = await apiClient.get('/projects', { params: { page, limit } });
  return {
    items: res.data?.data ?? [],
    meta: res.data?.meta ?? { page: 1, limit, total: 0, totalPages: 1 },
  };
}

export async function createProject(payload) {
  const res = await apiClient.post('/projects', payload);
  return res.data?.data?.project;
}

export async function updateProject(id, payload) {
  const res = await apiClient.put(`/projects/${id}`, payload);
  return res.data?.data?.project;
}

export async function deleteProject(id) {
  const res = await apiClient.delete(`/projects/${id}`);
  return res.data?.data;
}

export async function fetchBudgetsByMonth(month) {
  const res = await apiClient.get('/budgets', {
    params: month ? { month } : undefined,
  });
  return res.data?.data ?? [];
}
