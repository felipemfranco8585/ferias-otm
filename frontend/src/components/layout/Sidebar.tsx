import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, Clock, Users, Briefcase,
  BarChart3, Settings, LogOut, ChevronRight, TreePalm, UserCheck, DatabaseZap
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { usersApi } from '@/api/users'
import { cn } from '@/utils/cn'
import { COUNTRY_FLAGS } from '@/utils/format'

interface NavItem {
  to: string
  icon: React.ReactNode
  label: string
  roles?: string[]
  badge?: string
}

const employeeNav: NavItem[] = [
  { to: '/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
  { to: '/minhas-ferias', icon: <TreePalm size={18} />, label: 'Minhas Férias' },
  { to: '/solicitar', icon: <Clock size={18} />, label: 'Nova Solicitação' },
]

const managerNav: NavItem[] = [
  { to: '/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
  { to: '/aprovacoes', icon: <Clock size={18} />, label: 'Aprovações' },
  { to: '/equipe', icon: <Users size={18} />, label: 'Minha Equipe' },
  { to: '/calendario', icon: <CalendarDays size={18} />, label: 'Calendário' },
  { to: '/minhas-ferias', icon: <TreePalm size={18} />, label: 'Minhas Férias' },
]


function NavSection({ items }: { items: NavItem[] }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group',
              isActive
                ? 'bg-sidebar-active text-white'
                : 'text-slate-400 hover:bg-sidebar-hover hover:text-white'
            )
          }
        >
          <span className="transition-transform group-hover:scale-110">{item.icon}</span>
          <span className="flex-1">{item.label}</span>
          {item.badge && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-500 text-white text-[10px] font-bold">
              {item.badge}
            </span>
          )}
          <ChevronRight size={14} className="opacity-0 group-hover:opacity-40 transition-opacity" />
        </NavLink>
      ))}
    </nav>
  )
}

export function Sidebar() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN'

  const isSuperAdmin = user?.role === 'SUPER_ADMIN'

  const { data: pendingData } = useQuery({
    queryKey: ['users-pending-count'],
    queryFn: () => usersApi.list({ active: false, pageSize: 1 }),
    enabled: isAdmin,
    refetchInterval: 60000,
  })

  const { data: pendingDeletionData } = useQuery({
    queryKey: ['users-pending-deletion-count'],
    queryFn: () => usersApi.list({ pendingDeletion: true, pageSize: 1 }),
    enabled: isSuperAdmin,
    refetchInterval: 60000,
  })

  const pendingCount = (pendingData?.total || 0) + (pendingDeletionData?.total || 0)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const adminNav = [
    { to: '/admin/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { to: '/admin/pendentes', icon: <UserCheck size={18} />, label: 'Usuários Pendentes', badge: pendingCount > 0 ? String(pendingCount) : undefined },
    { to: '/aprovacoes', icon: <Clock size={18} />, label: 'Aprovações' },
    { to: '/admin/usuarios', icon: <Users size={18} />, label: 'Usuários' },
    { to: '/admin/relatorios', icon: <BarChart3 size={18} />, label: 'Relatórios' },
    { to: '/admin/enriquecimento', icon: <DatabaseZap size={18} />, label: 'Enriquecimento' },
    // Apenas SUPER_ADMIN
    ...(user?.role === 'SUPER_ADMIN' ? [
      { to: '/admin/projetos', icon: <Briefcase size={18} />, label: 'Projetos' },
      { to: '/admin/configuracoes', icon: <Settings size={18} />, label: 'Configurações' },
    ] : []),
  ]

  const navItems =
    isAdmin ? adminNav :
    user?.role === 'MANAGER' ? managerNav :
    employeeNav

  const flag = user?.role === 'SUPER_ADMIN' ? null : (COUNTRY_FLAGS[user?.project?.code?.split('-')[0] || ''] || '🌎')

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-sidebar flex flex-col z-30">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-sidebar-border">
        {/* Accenture ">" symbol */}
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#A100FF]">
          <svg viewBox="0 0 40 40" className="h-5 w-5 fill-white">
            <path d="M8 6 L32 20 L8 34" strokeLinecap="round" strokeLinejoin="round" stroke="white" strokeWidth="5" fill="none"/>
          </svg>
        </div>
        <div>
          <p className="text-white font-semibold text-sm leading-none">Accenture</p>
          <p className="text-slate-400 text-xs mt-0.5">LATAM · Férias OTM</p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <NavSection items={navItems} />
      </div>

      {/* User profile */}
      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-600/20 text-primary-400 font-semibold text-sm">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-medium truncate">
              {flag && `${flag} `}{user?.firstName} {user?.lastName}
            </p>
            <p className="text-slate-500 text-[11px] truncate">{user?.enterpriseId}</p>
          </div>
          <button
            onClick={handleLogout}
            className="text-slate-500 hover:text-red-400 transition-colors p-1 rounded"
            title="Sair"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  )
}
