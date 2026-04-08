import api from './client'

export const reportsApi = {
  dashboard: () => api.get('/reports/dashboard').then(r => r.data),
  vacations: (params?: Record<string, string | number>) =>
    api.get('/reports/vacations', { params }).then(r => r.data),
  balances: (params?: Record<string, string | number>) =>
    api.get('/reports/balances', { params }).then(r => r.data),
  atRisk: (params?: { year?: number; projectId?: string }) =>
    api.get('/reports/at-risk', { params }).then(r => r.data),
}
