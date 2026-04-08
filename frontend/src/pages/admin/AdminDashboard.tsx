import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Users, Briefcase, Clock, AlertTriangle, TrendingUp, UserCheck, CalendarDays, BarChart2 } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie,
  AreaChart, Area, CartesianGrid,
} from 'recharts'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { reportsApi } from '@/api/reports'
import { usersApi } from '@/api/users'
import { COUNTRY_FLAGS } from '@/utils/format'

const MONTH_NAMES: Record<string, string> = {
  '01': 'Jan', '02': 'Fev', '03': 'Mar', '04': 'Abr',
  '05': 'Mai', '06': 'Jun', '07': 'Jul', '08': 'Ago',
  '09': 'Set', '10': 'Out', '11': 'Nov', '12': 'Dez',
}

const PROJECT_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

interface ProjectStat {
  id: string
  code: string
  name: string
  employees: number
  pendingCount: number
  usedDays: number
  totalDays: number
  programmedPct: number
}

// Tooltip customizado para dark mode
function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="card px-3 py-2 text-xs shadow-lg" style={{ minWidth: 100 }}>
      <p style={{ color: 'var(--text-muted)' }} className="mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: 'var(--text-primary)' }} className="font-semibold">{p.name}: {p.value}</p>
      ))}
    </div>
  )
}

export function AdminDashboard() {
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: reportsApi.dashboard })
  const { data: pendingUsersData } = useQuery({
    queryKey: ['users-pending-count'],
    queryFn: () => usersApi.list({ active: false, pageSize: 1 }),
  })

  if (isLoading) return <AppShell title="Dashboard Administrador"><PageLoader /></AppShell>

  const projectStats: ProjectStat[] = data?.projectStats || []
  const totalUsers: number = data?.totalUsers || 0
  const activeUsers: number = data?.activeUsers || 0
  const pendingRequests: number = data?.pendingRequests || 0
  const pendingUsers: number = pendingUsersData?.total || 0

  // Totais calculados dos projetos
  const totalUsedDays = projectStats.reduce((s, p) => s + p.usedDays, 0)
  const totalAvailDays = projectStats.reduce((s, p) => s + p.totalDays, 0)
  const overallPct = totalAvailDays > 0 ? Math.round((totalUsedDays / totalAvailDays) * 100) : 0

  const requestsByMonth = (data?.requestsByMonth || []).map((r: { month: string; count: number }) => ({
    month: MONTH_NAMES[String(r.month).padStart(2, '0')] || r.month,
    Solicitações: Number(r.count),
  }))

  const projectPie = projectStats
    .filter(p => p.employees > 0)
    .map((p, i) => ({
      name: p.code,
      value: p.employees,
      color: PROJECT_COLORS[i % PROJECT_COLORS.length],
    }))

  const inactiveUsers = totalUsers - activeUsers

  return (
    <AppShell title="Dashboard — Administrador" subtitle="Visão geral de toda a operação LATAM">
      <div className="space-y-6">

        {/* ── KPIs ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Colaboradores Ativos',
              value: activeUsers,
              sub: `${inactiveUsers > 0 ? `${inactiveUsers} inativos` : 'Todos ativos'}`,
              icon: <Users size={20} />,
              color: 'bg-blue-50 text-blue-600',
              to: '/admin/usuarios',
            },
            {
              label: 'Aprovações Pendentes',
              value: pendingRequests,
              sub: pendingRequests > 0 ? 'Requer atenção' : 'Nenhuma pendência',
              icon: <Clock size={20} />,
              color: pendingRequests > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600',
              urgent: pendingRequests > 0,
              to: '/aprovacoes',
            },
            {
              label: 'Usuários Aguardando',
              value: pendingUsers,
              sub: pendingUsers > 0 ? 'Aguardando aprovação' : 'Nenhum pendente',
              icon: <UserCheck size={20} />,
              color: pendingUsers > 0 ? 'bg-violet-50 text-violet-600' : 'bg-slate-50 text-slate-400',
              urgent: pendingUsers > 0,
              to: '/admin/pendentes',
            },
            {
              label: 'Férias Programadas',
              value: `${overallPct}%`,
              sub: `${totalUsedDays} / ${totalAvailDays} dias`,
              icon: <CalendarDays size={20} />,
              color: overallPct > 70 ? 'bg-emerald-50 text-emerald-600' : overallPct > 40 ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600',
              to: '/admin/relatorios',
            },
          ].map((item, i) => (
            <Link
              key={i}
              to={item.to}
              className={`relative stat-card hover:ring-2 hover:ring-primary-200 transition-all cursor-pointer no-underline ${item.urgent ? 'ring-1 ring-amber-300' : ''}`}
            >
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
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{item.sub}</p>
              </div>
            </Link>
          ))}
        </div>

        {/* ── Gráficos linha 1 ── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

          {/* Área: solicitações por mês (3/5) */}
          <div className="card p-5 lg:col-span-3">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp size={16} style={{ color: 'var(--text-muted)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Solicitações por Mês</h2>
              <span className="ml-auto text-xs" style={{ color: 'var(--text-muted)' }}>últimos 12 meses</span>
            </div>
            {requestsByMonth.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={requestsByMonth}>
                  <defs>
                    <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="Solicitações" stroke="#6366f1" strokeWidth={2.5} fill="url(#grad)" dot={{ r: 3, fill: '#6366f1', strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-48 flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>Sem dados suficientes</div>
            )}
          </div>

          {/* Pizza: colaboradores por projeto (2/5) */}
          <div className="card p-5 lg:col-span-2">
            <div className="flex items-center gap-2 mb-2">
              <Briefcase size={16} style={{ color: 'var(--text-muted)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Por Projeto</h2>
            </div>
            {projectPie.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={projectPie} cx="50%" cy="50%" outerRadius={68} innerRadius={30} paddingAngle={3} dataKey="value">
                      {projectPie.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: number, _name, entry) => [`${v} colab.`, entry.payload.name]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 justify-center">
                  {projectPie.map((d, i) => (
                    <div key={i} className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{d.name}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-48 flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>Nenhum projeto ativo</div>
            )}
          </div>
        </div>

        {/* ── Gráfico de barras + Projetos ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Barras: % programadas por projeto */}
          {projectStats.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart2 size={16} style={{ color: 'var(--text-muted)' }} />
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>% Férias Programadas</h2>
                </div>
                <Link to="/admin/relatorios" className="text-xs text-primary-600 font-medium hover:underline">Ver relatórios</Link>
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={projectStats} margin={{ left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit="%" domain={[0, 100]} />
                  <Tooltip formatter={(v: number) => [`${v}%`, 'Programado']} content={<CustomTooltip />} />
                  <Bar dataKey="programmedPct" radius={[6, 6, 0, 0]} name="Programado">
                    {projectStats.map((p, i) => (
                      <Cell key={i} fill={p.programmedPct > 70 ? '#10b981' : p.programmedPct > 40 ? '#f59e0b' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="flex gap-4 mt-2 justify-center">
                {[{ l: '> 70% — Bom', c: '#10b981' }, { l: '40–70% — Atenção', c: '#f59e0b' }, { l: '< 40% — Crítico', c: '#ef4444' }].map((x, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: x.c }} />
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{x.l}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabela resumo de projetos */}
          <div className="card">
            <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border-light)' }}>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Resumo por Projeto</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Projeto</th>
                    <th className="text-right">Colab.</th>
                    <th className="text-right">Pend.</th>
                    <th>Progresso</th>
                  </tr>
                </thead>
                <tbody>
                  {projectStats.map((p, i) => {
                    const flag = COUNTRY_FLAGS[p.code.split('-')[0]] || '🌎'
                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="flex items-center gap-2">
                            <span className="text-base">{flag}</span>
                            <div>
                              <p className="font-medium text-xs leading-tight" style={{ color: 'var(--text-primary)' }}>{p.name}</p>
                              <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{p.code}</p>
                            </div>
                          </div>
                        </td>
                        <td className="text-right font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{p.employees}</td>
                        <td className="text-right">
                          {p.pendingCount > 0 ? (
                            <span className="badge badge-pending text-xs">{p.pendingCount}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }} className="text-xs">—</span>
                          )}
                        </td>
                        <td>
                          <div className="flex items-center gap-2 min-w-[90px]">
                            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border)' }}>
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, p.programmedPct)}%`,
                                  background: p.programmedPct > 70 ? '#10b981' : p.programmedPct > 40 ? '#f59e0b' : '#ef4444',
                                }}
                              />
                            </div>
                            <span className="text-xs shrink-0 w-7 text-right" style={{ color: 'var(--text-muted)' }}>{p.programmedPct}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Ações rápidas ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { to: '/admin/usuarios', label: 'Gerenciar Usuários', icon: <Users size={18} />, color: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-100' },
            { to: '/admin/projetos', label: 'Configurar Projetos', icon: <Briefcase size={18} />, color: 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-100' },
            { to: '/admin/relatorios', label: 'Ver Relatórios', icon: <TrendingUp size={18} />, color: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-100' },
            { to: '/admin/relatorios?tab=risk', label: 'Colaboradores em Risco', icon: <AlertTriangle size={18} />, color: 'bg-red-50 hover:bg-red-100 text-red-700 border-red-100' },
          ].map((item, i) => (
            <Link key={i} to={item.to} className={`flex items-center gap-3 p-4 rounded-xl border transition-colors no-underline ${item.color}`}>
              {item.icon}
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          ))}
        </div>

      </div>
    </AppShell>
  )
}
