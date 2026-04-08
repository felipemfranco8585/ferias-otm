import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { TreePalm, Clock, CheckCircle2, Plus } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { reportsApi } from '@/api/reports'
import { useAuthStore } from '@/store/authStore'
import { formatDate } from '@/utils/format'
import { VacationRequest } from '@/types'

function BalanceCard({ label, value, color, icon }: { label: string; value: number; color: string; icon: React.ReactNode }) {
  return (
    <div className="stat-card">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
        {icon}
      </div>
      <div>
        <p className="stat-card-value">{value}</p>
        <p className="stat-card-label">{label}</p>
      </div>
    </div>
  )
}

export function EmployeeDashboard() {
  const user = useAuthStore(s => s.user)
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: reportsApi.dashboard })

  if (isLoading) return <AppShell title="Dashboard"><PageLoader /></AppShell>

  const balance = data?.balance
  const available = balance ? balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays : 0
  const recentRequests: VacationRequest[] = data?.recentRequests || []

  return (
    <AppShell
      title={`Olá, ${user?.firstName}! 👋`}
      subtitle="Acompanhe suas férias e solicitações"
    >
      <div className="space-y-6">
        {/* Saldo */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <BalanceCard
            label="Dias disponíveis"
            value={available}
            color="bg-emerald-50 text-emerald-600"
            icon={<TreePalm size={20} />}
          />
          <BalanceCard
            label="Dias utilizados"
            value={balance?.usedDays || 0}
            color="bg-blue-50 text-blue-600"
            icon={<CheckCircle2 size={20} />}
          />
          <BalanceCard
            label="Dias pendentes"
            value={balance?.pendingDays || 0}
            color="bg-amber-50 text-amber-600"
            icon={<Clock size={20} />}
          />
          <BalanceCard
            label="Total no ano"
            value={balance?.totalDays || 0}
            color="bg-purple-50 text-purple-600"
            icon={<XCircle size={20} />}
          />
        </div>

        {/* Ações rápidas */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Link to="/solicitar" className="card-hover p-5 flex items-center gap-4 group cursor-pointer">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-600 text-white group-hover:bg-primary-700 transition-colors">
              <Plus size={22} />
            </div>
            <div>
              <p className="font-semibold text-slate-800">Nova Solicitação</p>
              <p className="text-sm text-slate-500">Solicitar período de férias</p>
            </div>
          </Link>
          <Link to="/minhas-ferias" className="card-hover p-5 flex items-center gap-4 group cursor-pointer">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600 group-hover:bg-slate-200 transition-colors">
              <TreePalm size={22} />
            </div>
            <div>
              <p className="font-semibold text-slate-800">Minhas Férias</p>
              <p className="text-sm text-slate-500">Ver histórico completo</p>
            </div>
          </Link>
          <div className="card p-5 flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <p className="font-semibold text-slate-800">Saldo {new Date().getFullYear()}</p>
              <p className="text-sm text-slate-500">{available} dias disponíveis</p>
            </div>
          </div>
        </div>

        {/* Solicitações recentes */}
        <div className="card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-800">Solicitações Recentes</h2>
            <Link to="/minhas-ferias" className="text-xs text-primary-600 font-medium hover:underline">
              Ver todas
            </Link>
          </div>
          {recentRequests.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Nenhuma solicitação encontrada
            </div>
          ) : (
            <table className="table-base">
              <thead>
                <tr>
                  <th>Período</th>
                  <th>Dias</th>
                  <th>Tipo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentRequests.map((req: VacationRequest) => (
                  <tr key={req.id}>
                    <td>
                      <span className="font-medium">{formatDate(req.startDate)}</span>
                      <span className="text-slate-400 mx-1">→</span>
                      <span>{formatDate(req.endDate)}</span>
                    </td>
                    <td>
                      <span className="font-semibold text-slate-900">{req.totalDays}</span>
                      <span className="text-slate-400 text-xs ml-1">dias úteis</span>
                    </td>
                    <td className="text-slate-500 capitalize">
                      {req.type === 'ANNUAL' ? 'Anuais' : req.type === 'FRACTIONAL' ? 'Fracionadas' : req.type}
                    </td>
                    <td><StatusBadge status={req.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  )
}
