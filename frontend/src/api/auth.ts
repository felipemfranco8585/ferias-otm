import api from './client'
import { AuthUser } from '@/types'

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: AuthUser
}

export const authApi = {
  login: (enterpriseId: string, password: string) =>
    api.post<LoginResponse>('/auth/login', { enterpriseId, password }).then(r => r.data),

  refresh: (refreshToken: string) =>
    api.post<{ accessToken: string }>('/auth/refresh', { refreshToken }).then(r => r.data),

  logout: () => api.post('/auth/logout'),
}
