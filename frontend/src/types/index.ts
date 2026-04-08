export type Role = 'EMPLOYEE' | 'MANAGER' | 'SUPER_ADMIN'
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type VacationType = 'ANNUAL' | 'FRACTIONAL' | 'COLLECTIVE' | 'UNPAID'

export interface Project {
  id: string
  code: string
  name: string
  country: string
  timezone: string
  annualVacationDays: number
  allowFractional: boolean
  minFractionDays: number
  maxFractions: number
  active: boolean
}

export interface UserSummary {
  id: string
  enterpriseId: string
  email: string
  firstName: string
  lastName: string
  role: Role
  projectId: string
  managerId?: string | null
  project: { code: string; name: string }
  manager?: { id: string; firstName: string; lastName: string; enterpriseId: string } | null
  department?: string | null
  position?: string | null
  hireDate: string
  active: boolean
  lastLoginAt?: string | null
}

export interface VacationBalance {
  id: string
  userId: string
  year: number
  totalDays: number
  usedDays: number
  pendingDays: number
  carriedOverDays: number
  availableDays: number
}

export interface VacationRequest {
  id: string
  type: VacationType
  status: RequestStatus
  startDate: string
  endDate: string
  totalDays: number
  calendarDays: number
  year: number
  reason?: string | null
  rejectionReason?: string | null
  submittedAt: string
  reviewedAt?: string | null
  employee: {
    id: string
    firstName: string
    lastName: string
    enterpriseId: string
    project: { code: string; name: string }
  }
  approver?: { id: string; firstName: string; lastName: string } | null
  approvalHistory?: ApprovalHistory[]
}

export interface ApprovalHistory {
  id: string
  fromStatus: RequestStatus
  toStatus: RequestStatus
  comment?: string | null
  createdAt: string
  actor: { firstName: string; lastName: string; role: Role }
}

export interface AuthUser {
  id: string
  enterpriseId: string
  email: string
  firstName: string
  lastName: string
  role: Role
  project: { code: string; name: string }
  managerId?: string | null
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}
