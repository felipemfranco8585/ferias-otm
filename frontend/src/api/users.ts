import api from './client'
import { UserSummary } from '@/types'

interface ListUsersParams {
  page?: number
  pageSize?: number
  projectId?: string
  role?: string
  search?: string
  active?: boolean
  pendingDeletion?: boolean
}

interface CreateUserInput {
  email: string
  password?: string
  role?: string
  projectId?: string | null
  managerId?: string | null
  department?: string | null
  position?: string | null
  hireDate: string
}

export const usersApi = {
  me: () => api.get<UserSummary>('/users/me').then(r => r.data),

  list: (params?: ListUsersParams) =>
    api.get<{ users: UserSummary[]; total: number; totalPages: number }>('/users', { params }).then(r => r.data),

  getTeam: () => api.get<UserSummary[]>('/users/team').then(r => r.data),

  getById: (id: string) => api.get<UserSummary>(`/users/${id}`).then(r => r.data),

  create: (data: CreateUserInput) =>
    api.post<UserSummary>('/users', data).then(r => r.data),

  update: (id: string, data: Partial<CreateUserInput>) =>
    api.patch<UserSummary>(`/users/${id}`, data).then(r => r.data),

  activate: (id: string) =>
    api.patch<UserSummary>(`/users/${id}/activate`).then(r => r.data),

  toggleActive: (id: string) =>
    api.patch<UserSummary>(`/users/${id}/toggle-active`).then(r => r.data),

  resetPassword: (id: string, newPassword: string) =>
    api.patch(`/users/${id}/reset-password`, { newPassword }).then(r => r.data),

  setInitialPassword: (newPassword: string) =>
    api.patch('/users/me/set-password', { newPassword }).then(r => r.data),

  delete: (id: string) =>
    api.delete(`/users/${id}`).then(r => r.data),

  requestDeletion: (id: string) =>
    api.post<UserSummary>(`/users/${id}/request-deletion`).then(r => r.data),

  cancelDeletion: (id: string) =>
    api.post<UserSummary>(`/users/${id}/cancel-deletion`).then(r => r.data),
}
