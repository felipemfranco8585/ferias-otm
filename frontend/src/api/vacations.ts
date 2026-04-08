import api from './client'
import { VacationRequest, VacationBalance } from '@/types'

interface ListParams {
  page?: number
  pageSize?: number
  status?: string
  year?: number
  employeeId?: string
}

interface CreateVacationInput {
  startDate: string
  endDate: string
  type?: string
  year?: number
  reason?: string
}

interface ReviewInput {
  status: 'APPROVED' | 'REJECTED'
  comment?: string
  rejectionReason?: string
}

export const vacationsApi = {
  list: (params?: ListParams) =>
    api.get<{ requests: VacationRequest[]; total: number; totalPages: number }>('/vacations', { params }).then(r => r.data),

  getBalance: (year?: number) =>
    api.get<VacationBalance>('/vacations/balance', { params: { year } }).then(r => r.data),

  getBalanceByUser: (userId: string, year?: number) =>
    api.get<VacationBalance>(`/vacations/balance/${userId}`, { params: { year } }).then(r => r.data),

  getPending: () =>
    api.get<VacationRequest[]>('/vacations/pending').then(r => r.data),

  getCalendar: (year: number, month?: number) =>
    api.get('/vacations/calendar', { params: { year, month } }).then(r => r.data),

  create: (data: CreateVacationInput) =>
    api.post<VacationRequest>('/vacations', data).then(r => r.data),

  review: (id: string, data: ReviewInput) =>
    api.patch<VacationRequest>(`/vacations/${id}/review`, data).then(r => r.data),

  cancel: (id: string) =>
    api.patch(`/vacations/${id}/cancel`).then(r => r.data),
}
