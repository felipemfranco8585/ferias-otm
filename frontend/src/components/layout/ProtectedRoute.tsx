import { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { Role } from '@/types'

const ROLE_HIERARCHY: Role[] = ['EMPLOYEE', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']

interface Props {
  children: ReactNode
  minRole?: Role
}

export function ProtectedRoute({ children, minRole = 'EMPLOYEE' }: Props) {
  const { user, isAuthenticated } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />
  }

  // Redireciona para definir senha no primeiro acesso
  if (user?.mustChangePassword && location.pathname !== '/definir-senha') {
    return <Navigate to="/definir-senha" replace />
  }

  if (user && ROLE_HIERARCHY.indexOf(user.role) < ROLE_HIERARCHY.indexOf(minRole)) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
