import { apiClient } from './client';

export async function fetchCosts(params = {}) {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleanParams[key] = value;
    }
  }

  const res = await apiClient.get('/costs', { params: cleanParams });
  return {
    items: res.data?.data ?? [],
    meta: res.data?.meta ?? { page: 1, limit: 6, total: 0, totalPages: 1, totalAmount: 0 },
  };
}

export async function createCost(payload) {
  const res = await apiClient.post('/costs', payload);
  return res.data?.data?.cost;
}

export async function updateCost(id, payload) {
  const res = await apiClient.put(`/costs/${id}`, payload);
  return res.data?.data?.cost;
}

export async function deleteCost(id) {
  const res = await apiClient.delete(`/costs/${id}`);
  return res.data?.data;
}

export async function downloadImportTemplate() {
  const res = await apiClient.get('/costs/import/template', {
    responseType: 'blob',
  });
  return res.data;
}

export async function importCosts({ file, dryRun = false, createMissingProjects = false }) {
  const formData = new FormData();
  formData.append('file', file);

  const res = await apiClient.post('/costs/import', formData, {
    params: {
      dryRun: String(Boolean(dryRun)),
      createMissingProjects: String(Boolean(createMissingProjects)),
    },
  });
  return res.data?.data;
}
