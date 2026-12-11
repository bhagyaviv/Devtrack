import api from './api';

export async function fetchDashboardStats() {
  const { data } = await api.get('/dashboard/stats');
  return data.data;
}

export async function fetchIssues(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await api.get('/issues', { params: cleanParams });
  return data;
}

export async function fetchIssueById(id) {
  const { data } = await api.get(`/issues/${id}`);
  return data.data;
}

export async function fetchIssueActivity(id) {
  const { data } = await api.get(`/issues/${id}/activity`);
  return data.data;
}

export async function createIssue(payload) {
  const { data } = await api.post('/issues', payload);
  return data.data;
}

export async function updateIssue(id, payload) {
  const { data } = await api.put(`/issues/${id}`, payload);
  return data.data;
}

export async function updateIssueStatus(id, status) {
  const { data } = await api.patch(`/issues/${id}/status`, { status });
  return data.data;
}

export async function deleteIssue(id) {
  const { data } = await api.delete(`/issues/${id}`);
  return data;
}
