import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { TreePalm, Clock, CheckCircle2, Plus, CalendarDays } from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { AppShell } from '@/components/layout/AppShell'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { reportsApi } from '@/api/reports'
import { useAuthStore } from '@/store/authStore'
import { formatDate } from '@/utils/format'
import { VacationRequest } from '@/types'

const DONUT_COLORS = ['#10b981', '#6366f1', '#f59e0b']

export function EmployeeDashboard() {
  const user = useAuthStore(s => s.user)
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: reportsApi.dashboard })

  if (isLoading) return <AppShell title="Dashboard"><PageLoader /></AppShell>

  const balance = data?.balance
  const available = balance
    ? Math.max(0, balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays)
    : 0
  const recentRequests: VacationRequest[] = data?.recentRequests || []
  const total = (balance?.totalDays || 0) + (balance?.carriedOverDays || 0)
  const usedPct = total > 0 ? Math.round(((balance?.usedDays || 0) / total) * 100) : 0
  const pendingPct = total > 0 ? Math.round(((balance?.pendingDays || 0) / total) * 100) : 0

  const donutData = [
    { name: 'Disponíveis', value: available },
    { name: 'Utilizados', value: balance?.usedDays || 0 },
    { name: 'Pendentes', value: balance?.pendingDays || 0 },
  ].filter(d => d.value > 0)

  return (
    <AppShell title={`Olá, ${user?.firstName}!`} subtitle="Acompanhe suas férias e solicitações">
      <div className="space-y-6">

        {/* Saldo visual: donut + KPIs */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Donut */}
          <div className="card p-5 flex flex-col items-center justify-center">
            <p className="text-sm font-semibold text-slate-700 mb-2">Saldo {new Date().getFullYear()}</p>
            <div className="relative w-[180px] h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={donutData} cx="50%" cy="50%" innerRadius={56} outerRadius={80} paddingAngle={2} dataKey="value" startAngle={90} endAngle={-270}>
                    {donutData.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => `${v} dias`} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-3xl font-bold text-slate-800">{available}</span>
                <span className="text-xs text-slate-500">dias livres</span>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3 mt-3">
              {donutData.map((d, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: DONUT_COLORS[i] }} />
                  <span className="text-xs text-slate-500">{d.name} ({d.value}d)</span>
                </div>
              ))}
            </div>
          </div>

          {/* KPI cards */}
          <div className="lg:col-span-2 grid grid-cols-2 gap-4">
            {[
              {
                label: 'Dias disponíveis', value: available,
                color: 'bg-emerald-50 text-emerald-600', icon: <TreePalm size={20} />,
                sub: `de ${total} dias totais`,
              },
              {
                label: 'Dias utilizados', value: balance?.usedDays || 0,
                color: 'bg-indigo-50 text-indigo-600', icon: <CheckCircle2 size={20} />,
                sub: `${usedPct}% do saldo`,
              },
              {
                label: 'Pendente de aprovação', value: balance?.pendingDays || 0,
                color: 'bg-amber-50 text-amber-600', icon: <Clock size={20} />,
                sub: balance?.pendingDays ? 'aguardando gestor' : 'nenhum pendente',
              },
              {
                label: 'Total no ano', value: total,
                color: 'bg-purple-50 text-purple-600', icon: <CalendarDays size={20} />,
                sub: balance?.carriedOverDays ? `+${balance.carriedOverDays}d acumulados` : 'direito base',
              },
            ].map((item, i) => (
              <div key={i} className="stat-card">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>{item.icon}</div>
                <div>
                  <p className="stat-card-value">{item.value}</p>
                  <p className="stat-card-label">{item.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Barra de progresso do saldo */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-800">Utilização do saldo</h2>
            <span className="text-xs text-slate-500">{balance?.usedDays || 0} utilizados · {balance?.pendingDays || 0} pendentes · {available} disponíveis</span>
          </div>
          <div className="h-4 bg-slate-100 rounded-full overflow-hidden flex">
            <div
              className="h-full bg-indigo-500 transition-all rounded-l-full"
              style={{ width: `${usedPct}%` }}
            />
            <div
              className="h-full bg-amber-400 transition-all"
              style={{ width: `${pendingPct}%` }}
            />
            <div className="h-full flex-1 bg-emerald-100" />
          </div>
          <div className="flex gap-5 mt-2">
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-indigo-500" /><span className="text-xs text-slate-500">Utilizados</span></div>
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" /><span className="text-xs text-slate-500">Pendentes</span></div>
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-200" /><span className="text-xs text-slate-500">Disponíveis</span></div>
          </div>
        </div>

        {/* Ações rápidas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
        </div>

        {/* Solicitações recentes */}
        <div className="card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-800">Solicitações Recentes</h2>
            <Link to="/minhas-ferias" className="text-xs text-primary-600 font-medium hover:underline">Ver todas</Link>
          </div>
          {recentRequests.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">Nenhuma solicitação encontrada</div>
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
                    <td className="text-slate-500">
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
