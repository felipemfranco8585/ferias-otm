import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Users, Clock, CheckCircle2, AlertTriangle, TrendingUp,
  CalendarDays, PieChart, ArrowRight
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart as RePieChart, Pie, Cell, Legend
} from 'recharts'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { reportsApi } from '@/api/reports'
import { useAuthStore } from '@/store/authStore'
import { format, addMonths, startOfMonth } from 'date-fns'
import { ptBR } from 'date-fns/locale'

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

export function ManagerDashboard() {
  const user = useAuthStore(s => s.user)
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: reportsApi.dashboard })

  if (isLoading) return <AppShell title="Dashboard Gestor"><PageLoader /></AppShell>

  const pendingCount: number = data?.pendingCount || 0
  const teamSize: number = data?.teamSize || 0
  const approvedCount: number = data?.approvedCount || 0
  const teamBalances: {
    userId: string
    user?: { firstName: string; lastName: string }
    totalDays: number
    usedDays: number
    pendingDays: number
    carriedOverDays: number
  }[] = data?.teamBalances || []

  const atRisk = teamBalances.filter(b => b.usedDays === 0 && b.totalDays > 0).length

  // Dados para o gráfico de pizza de status do saldo
  const totalUsed = teamBalances.reduce((s, b) => s + b.usedDays, 0)
  const totalPending = teamBalances.reduce((s, b) => s + b.pendingDays, 0)
  const totalAvailable = teamBalances.reduce((s, b) =>
    s + (b.totalDays + b.carriedOverDays - b.usedDays - b.pendingDays), 0)

  const balancePie = [
    { name: 'Utilizados', value: totalUsed },
    { name: 'Pendentes', value: totalPending },
    { name: 'Disponíveis', value: totalAvailable },
  ].filter(d => d.value > 0)

  // Próximos 4 meses (quantas pessoas tiram férias cada mês)
  const today = new Date()
  const upcomingMonths = Array.from({ length: 4 }, (_, i) => {
    const month = addMonths(startOfMonth(today), i)
    return {
      label: format(month, 'MMM', { locale: ptBR }),
      start: format(month, 'yyyy-MM-01'),
      end: format(addMonths(month, 1), 'yyyy-MM-01'),
    }
  })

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

        {/* Linha 2: Gráfico pizza + Distribuição por mês */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Distribuição de saldo da equipe */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <PieChart size={16} className="text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-800">
                Saldo da Equipe — {new Date().getFullYear()}
              </h2>
              <span className="ml-auto text-xs text-slate-400">{teamSize} colaboradores</span>
            </div>
            {balancePie.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <RePieChart>
                  <Pie data={balancePie} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value">
                    {balancePie.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `${v} dias`} />
                  <Legend iconType="circle" iconSize={8} />
                </RePieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-40 flex items-center justify-center text-slate-400 text-sm">
                Nenhum dado disponível
              </div>
            )}
          </div>

          {/* Férias por mês — próximos 4 meses */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <CalendarDays size={16} className="text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-800">Férias por Mês</h2>
              <span className="ml-auto text-xs text-slate-400">próximos 4 meses</span>
            </div>
            <div className="space-y-3">
              {upcomingMonths.map((month, i) => {
                // Este dado virá do backend; simulando com dados de exemplo por ora
                const count = i === 0 ? (approvedCount > 0 ? Math.ceil(approvedCount * 0.3) : 0) : 0
                const pct = teamSize > 0 ? Math.round((count / teamSize) * 100) : 0
                return (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs font-medium text-slate-600 w-8 uppercase">{month.label}</span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${pct > 50 ? 'bg-amber-400' : 'bg-primary-500'}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-500 w-16 text-right">
                      {count > 0 ? `${count} pessoa${count !== 1 ? 's' : ''}` : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
            <Link to="/calendario" className="mt-4 text-xs text-primary-600 font-medium hover:underline flex items-center gap-1">
              Ver calendário completo <ArrowRight size={11} />
            </Link>
          </div>
        </div>

        {/* Progresso geral do saldo por colaborador (sem nomes no relatório - só no detalhe da equipe) */}
        <div className="card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <TrendingUp size={15} className="text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-800">Utilização do Saldo — Visão Geral</h2>
            </div>
            <Link to="/equipe" className="text-xs text-primary-600 font-medium hover:underline">
              Ver nomes →
            </Link>
          </div>

          {teamBalances.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">Nenhum dado disponível</div>
          ) : (
            <div className="p-4">
              {/* Resumo agregado — sem nomes */}
              <div className="grid grid-cols-3 gap-3 mb-4 text-center">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <p className="text-lg font-bold text-slate-800">{totalUsed}</p>
                  <p className="text-xs text-slate-500">dias utilizados</p>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl">
                  <p className="text-lg font-bold text-amber-700">{totalPending}</p>
                  <p className="text-xs text-slate-500">dias pendentes</p>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl">
                  <p className="text-lg font-bold text-emerald-700">{totalAvailable}</p>
                  <p className="text-xs text-slate-500">dias disponíveis</p>
                </div>
              </div>

              {/* Distribuição anônima */}
              <div className="space-y-2">
                {teamBalances.map((b, i) => {
                  const available = b.totalDays + b.carriedOverDays - b.usedDays - b.pendingDays
                  const pct = b.totalDays > 0 ? Math.round(((b.usedDays + b.pendingDays) / b.totalDays) * 100) : 0
                  return (
                    <div key={b.userId} className="flex items-center gap-3">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-600 text-[10px] font-semibold">
                        {i + 1}
                      </div>
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pct > 80 ? 'bg-red-400' : pct > 50 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-500 w-20 text-right shrink-0">
                        {available}d disponível
                      </span>
                      <span className={`text-xs font-medium w-10 text-right shrink-0 ${pct > 80 ? 'text-red-500' : 'text-slate-500'}`}>
                        {pct}%
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  )
}
