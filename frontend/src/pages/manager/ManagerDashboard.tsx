import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Users, Clock, CheckCircle2, AlertTriangle, ArrowRight, TrendingUp } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart as RePieChart, Pie, Cell, Legend,
  BarChart as HBarChart,
} from 'recharts'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { reportsApi } from '@/api/reports'
import { useAuthStore } from '@/store/authStore'

const COLORS = { used: '#6366f1', pending: '#f59e0b', available: '#10b981' }

interface TeamBalance {
  userId: string
  totalDays: number
  usedDays: number
  pendingDays: number
  carriedOverDays: number
  user?: { firstName: string; lastName: string }
}

export function ManagerDashboard() {
  const user = useAuthStore(s => s.user)
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: reportsApi.dashboard })

  if (isLoading) return <AppShell title="Dashboard Gestor"><PageLoader /></AppShell>

  const pendingCount: number = data?.pendingCount || 0
  const teamSize: number = data?.teamSize || 0
  const approvedCount: number = data?.approvedCount || 0
  const teamBalances: TeamBalance[] = data?.teamBalances || []

  const atRisk = teamBalances.filter(b => b.usedDays === 0 && b.totalDays > 0).length

  // Dados do gráfico de pizza
  const totalUsed = teamBalances.reduce((s, b) => s + b.usedDays, 0)
  const totalPending = teamBalances.reduce((s, b) => s + b.pendingDays, 0)
  const totalAvailable = teamBalances.reduce((s, b) =>
    s + Math.max(0, b.totalDays + b.carriedOverDays - b.usedDays - b.pendingDays), 0)
  const grandTotal = totalUsed + totalPending + totalAvailable

  const balancePie = [
    { name: 'Utilizados', value: totalUsed, color: COLORS.used },
    { name: 'Pendentes', value: totalPending, color: COLORS.pending },
    { name: 'Disponíveis', value: totalAvailable, color: COLORS.available },
  ].filter(d => d.value > 0)

  // Dados do gráfico horizontal por colaborador
  const memberChartData = teamBalances.map(b => ({
    name: b.user ? `${b.user.firstName} ${b.user.lastName.charAt(0)}.` : b.userId.slice(0, 8),
    Utilizados: b.usedDays,
    Pendentes: b.pendingDays,
    Disponíveis: Math.max(0, b.totalDays + b.carriedOverDays - b.usedDays - b.pendingDays),
  }))

  return (
    <AppShell
      title={`Dashboard — ${user?.firstName}`}
      subtitle="Visão do projeto e aprovações da equipe"
    >
      <div className="space-y-6">

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Aprovações Pendentes', value: pendingCount,
              icon: <Clock size={20} />, color: 'bg-amber-50 text-amber-600',
              urgent: pendingCount > 0, link: '/aprovacoes',
            },
            {
              label: 'Equipe', value: teamSize,
              icon: <Users size={20} />, color: 'bg-blue-50 text-blue-600',
              link: '/equipe',
            },
            {
              label: 'Férias Aprovadas (Ano)', value: approvedCount,
              icon: <CheckCircle2 size={20} />, color: 'bg-emerald-50 text-emerald-600',
            },
            {
              label: 'Sem Férias Programadas', value: atRisk,
              icon: <AlertTriangle size={20} />, color: 'bg-red-50 text-red-600',
              urgent: atRisk > 0,
            },
          ].map((item, i) => (
            <div key={i} className={`stat-card relative ${item.urgent ? 'ring-1 ring-amber-300' : ''}`}>
              {item.urgent && (
                <span className="absolute top-3 right-3 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                </span>
              )}
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>{item.icon}</div>
              <div>
                <p className="stat-card-value">{item.value}</p>
                <p className="stat-card-label">{item.label}</p>
              </div>
              {item.link && (
                <Link to={item.link} className="mt-1 text-xs text-primary-600 font-medium hover:underline flex items-center gap-1">
                  Ver detalhes <ArrowRight size={11} />
                </Link>
              )}
            </div>
          ))}
        </div>

        {/* Alerta pendentes */}
        {pendingCount > 0 && (
          <div className="card p-4 bg-amber-50 border-amber-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Clock size={18} className="text-amber-600" />
              <p className="text-sm font-semibold text-amber-800">
                {pendingCount} solicitação{pendingCount > 1 ? 'ões' : ''} aguardando aprovação
              </p>
            </div>
            <Link to="/aprovacoes" className="btn-primary btn-sm">Aprovar agora</Link>
          </div>
        )}

        {/* Gráficos: pizza + resumo */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Pizza de saldo da equipe */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-sm font-semibold text-slate-800">Saldo da Equipe — {new Date().getFullYear()}</h2>
              <span className="ml-auto text-xs text-slate-400">{teamSize} colaboradores</span>
            </div>
            {balancePie.length > 0 ? (
              <div className="relative">
                <ResponsiveContainer width="100%" height={200}>
                  <RePieChart>
                    <Pie data={balancePie} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value" startAngle={90} endAngle={-270}>
                      {balancePie.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => `${v} dias`} />
                    <Legend iconType="circle" iconSize={8} />
                  </RePieChart>
                </ResponsiveContainer>
                {/* Total no centro */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none" style={{ top: '10px', bottom: '40px' }}>
                  <span className="text-xl font-bold text-slate-800">{grandTotal}</span>
                  <span className="text-xs text-slate-500">dias totais</span>
                </div>
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-slate-400 text-sm">Nenhum dado disponível</div>
            )}
            {/* Resumo em 3 cards */}
            <div className="grid grid-cols-3 gap-2 mt-2">
              {[
                { label: 'Utilizados', value: totalUsed, color: 'text-indigo-600 bg-indigo-50' },
                { label: 'Pendentes', value: totalPending, color: 'text-amber-600 bg-amber-50' },
                { label: 'Disponíveis', value: totalAvailable, color: 'text-emerald-600 bg-emerald-50' },
              ].map((item, i) => (
                <div key={i} className={`rounded-xl p-2 text-center ${item.color}`}>
                  <p className="text-base font-bold">{item.value}</p>
                  <p className="text-[10px] font-medium">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Utilização por colaborador */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp size={16} className="text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-800">Utilização por Colaborador</h2>
            </div>
            {memberChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={memberChartData.length * 36 + 20}>
                <HBarChart data={memberChartData} layout="vertical" margin={{ left: 0, right: 8 }}>
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={75} />
                  <Tooltip formatter={(v: number) => `${v} dias`} />
                  <Bar dataKey="Utilizados" stackId="a" fill={COLORS.used} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Pendentes" stackId="a" fill={COLORS.pending} />
                  <Bar dataKey="Disponíveis" stackId="a" fill={COLORS.available} radius={[0, 4, 4, 0]} />
                </HBarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-40 flex items-center justify-center text-slate-400 text-sm">Nenhum dado disponível</div>
            )}
            <div className="flex gap-4 mt-3 justify-center">
              {[
                { label: 'Utilizados', color: COLORS.used },
                { label: 'Pendentes', color: COLORS.pending },
                { label: 'Disponíveis', color: COLORS.available },
              ].map((l, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: l.color }} />
                  <span className="text-xs text-slate-500">{l.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Links rápidos */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { to: '/aprovacoes', label: 'Aprovações', icon: <Clock size={18} />, color: 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-100' },
            { to: '/equipe', label: 'Minha Equipe', icon: <Users size={18} />, color: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-100' },
            { to: '/calendario', label: 'Calendário', icon: <CheckCircle2 size={18} />, color: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-100' },
          ].map((item, i) => (
            <Link key={i} to={item.to} className={`flex items-center gap-3 p-4 rounded-xl border transition-colors ${item.color}`}>
              {item.icon}
              <span className="text-sm font-medium">{item.label}</span>
              <ArrowRight size={14} className="ml-auto opacity-50" />
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
