import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { ToastContainer } from '@/components/shared/Toast'
import { useAuthStore } from '@/store/authStore'

// Auth
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage'

// Employee
import { EmployeeDashboard } from '@/pages/employee/EmployeeDashboard'
import { MyVacationsPage } from '@/pages/employee/MyVacationsPage'
import { RequestVacationPage } from '@/pages/employee/RequestVacationPage'

// Manager
import { ManagerDashboard } from '@/pages/manager/ManagerDashboard'
import { ApprovalsPage } from '@/pages/manager/ApprovalsPage'
import { TeamPage } from '@/pages/manager/TeamPage'
import { TeamCalendarPage } from '@/pages/manager/TeamCalendarPage'

// Admin
import { AdminDashboard } from '@/pages/admin/AdminDashboard'
import { UsersManagementPage } from '@/pages/admin/UsersManagementPage'
import { ProjectsPage } from '@/pages/admin/ProjectsPage'
import { ReportsPage } from '@/pages/admin/ReportsPage'
import { MfaSetupPage } from '@/pages/admin/MfaSetupPage'

function DashboardRedirect() {
  const user = useAuthStore(s => s.user)
  if (user?.role === 'SUPER_ADMIN') return <Navigate to="/admin/dashboard" replace />
  return <EmployeeDashboard />
}

function ManagerDashboardRouted() {
  const user = useAuthStore(s => s.user)
  if (user?.role === 'SUPER_ADMIN') return <Navigate to="/admin/dashboard" replace />
  if (user?.role === 'MANAGER') return <ManagerDashboard />
  return <EmployeeDashboard />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Públicas */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/cadastro" element={<RegisterPage />} />
        <Route path="/verificar-email" element={<VerifyEmailPage />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Funcionário + Gestor */}
        <Route path="/dashboard" element={
          <ProtectedRoute><ManagerDashboardRouted /></ProtectedRoute>
        } />
        <Route path="/minhas-ferias" element={
          <ProtectedRoute><MyVacationsPage /></ProtectedRoute>
        } />
        <Route path="/solicitar" element={
          <ProtectedRoute><RequestVacationPage /></ProtectedRoute>
        } />

        {/* Gestor */}
        <Route path="/aprovacoes" element={
          <ProtectedRoute minRole="MANAGER"><ApprovalsPage /></ProtectedRoute>
        } />
        <Route path="/equipe" element={
          <ProtectedRoute minRole="MANAGER"><TeamPage /></ProtectedRoute>
        } />
        <Route path="/calendario" element={
          <ProtectedRoute minRole="MANAGER"><TeamCalendarPage /></ProtectedRoute>
        } />

        {/* Super Admin */}
        <Route path="/admin/dashboard" element={
          <ProtectedRoute minRole="SUPER_ADMIN"><AdminDashboard /></ProtectedRoute>
        } />
        <Route path="/admin/usuarios" element={
          <ProtectedRoute minRole="SUPER_ADMIN"><UsersManagementPage /></ProtectedRoute>
        } />
        <Route path="/admin/projetos" element={
          <ProtectedRoute minRole="SUPER_ADMIN"><ProjectsPage /></ProtectedRoute>
        } />
        <Route path="/admin/relatorios" element={
          <ProtectedRoute minRole="SUPER_ADMIN"><ReportsPage /></ProtectedRoute>
        } />
        <Route path="/admin/configuracoes" element={
          <ProtectedRoute minRole="SUPER_ADMIN"><MfaSetupPage /></ProtectedRoute>
        } />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  )
}
