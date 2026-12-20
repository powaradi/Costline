import { apiClient } from './client';

export async function fetchBudgets(month) {
  const res = await apiClient.get('/budgets', {
    params: month ? { month } : undefined,
  });
  return res.data?.data ?? [];
}

export async function upsertBudget(payload) {
  const res = await apiClient.put('/budgets', payload);
  return res.data?.data?.budget;
}

export async function deleteBudget(id) {
  const res = await apiClient.delete(`/budgets/${id}`);
  return res.data?.data;
}
