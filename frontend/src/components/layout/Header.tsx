import { Bell, Search } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { ROLE_LABELS } from '@/utils/format'

interface Props {
  title: string
  subtitle?: string
}

export function Header({ title, subtitle }: Props) {
  const user = useAuthStore(s => s.user)

  return (
    <header className="flex items-center justify-between px-6 py-4" style={{ backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-light)' }}>
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-ghost btn-sm p-2 rounded-lg">
          <Search size={18} style={{ color: 'var(--text-muted)' }} />
        </button>
        <button className="btn-ghost btn-sm p-2 rounded-lg relative">
          <Bell size={18} style={{ color: 'var(--text-muted)' }} />
        </button>
        <div className="flex items-center gap-2 pl-3" style={{ borderLeft: '1px solid var(--border)' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-primary-700 font-semibold text-sm">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          <div className="hidden sm:block">
            <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{user?.firstName} {user?.lastName}</p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{ROLE_LABELS[user?.role || '']}</p>
          </div>
        </div>
      </div>
    </header>
  )
}
