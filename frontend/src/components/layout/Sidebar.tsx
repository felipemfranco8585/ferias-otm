import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, CalendarDays, Clock, Users, Briefcase,
  BarChart3, Settings, LogOut, ChevronRight, TreePalm
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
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

const adminNav: NavItem[] = [
  { to: '/admin/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
  { to: '/admin/usuarios', icon: <Users size={18} />, label: 'Usuários' },
  { to: '/admin/projetos', icon: <Briefcase size={18} />, label: 'Projetos' },
  { to: '/admin/relatorios', icon: <BarChart3 size={18} />, label: 'Relatórios' },
  { to: '/admin/configuracoes', icon: <Settings size={18} />, label: 'Configurações' },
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

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navItems =
    user?.role === 'SUPER_ADMIN' ? adminNav :
    user?.role === 'MANAGER' ? managerNav :
    employeeNav

  const flag = COUNTRY_FLAGS[user?.project?.code?.split('-')[0] || ''] || '🌎'

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-sidebar flex flex-col z-30">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-sidebar-border">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white font-bold text-sm">
          A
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
              {flag} {user?.firstName} {user?.lastName}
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
