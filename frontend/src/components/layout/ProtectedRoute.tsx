import { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { Role } from '@/types'

const ROLE_HIERARCHY: Role[] = ['EMPLOYEE', 'MANAGER', 'SUPER_ADMIN']

interface Props {
  children: ReactNode
  minRole?: Role
}

export function ProtectedRoute({ children, minRole = 'EMPLOYEE' }: Props) {
  const { user, isAuthenticated } = useAuthStore()

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />
  }

  if (user && ROLE_HIERARCHY.indexOf(user.role) < ROLE_HIERARCHY.indexOf(minRole)) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
