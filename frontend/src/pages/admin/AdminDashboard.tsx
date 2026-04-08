import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Users, Briefcase, Clock, AlertTriangle, TrendingUp } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { reportsApi } from '@/api/reports'
import { COUNTRY_FLAGS } from '@/utils/format'

export function AdminDashboard() {
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: reportsApi.dashboard })

  if (isLoading) return <AppShell title="Dashboard Super Admin"><PageLoader /></AppShell>

  const projectStats = data?.projectStats || []
  const totalUsers: number = data?.totalUsers || 0
  const activeUsers: number = data?.activeUsers || 0
  const pendingRequests: number = data?.pendingRequests || 0

  return (
    <AppShell title="Dashboard — Super Admin" subtitle="Visão geral de toda a operação LATAM">
      <div className="space-y-6">
        {/* KPIs globais */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total de Colaboradores', value: totalUsers, icon: <Users size={20} />, color: 'bg-blue-50 text-blue-600' },
            { label: 'Colaboradores Ativos', value: activeUsers, icon: <Users size={20} />, color: 'bg-emerald-50 text-emerald-600' },
            { label: 'Aprovações Pendentes', value: pendingRequests, icon: <Clock size={20} />, color: 'bg-amber-50 text-amber-600', urgent: pendingRequests > 0 },
            { label: 'Projetos Ativos', value: projectStats.length, icon: <Briefcase size={20} />, color: 'bg-purple-50 text-purple-600' },
          ].map((item, i) => (
            <div key={i} className={`stat-card ${item.urgent ? 'ring-1 ring-amber-300' : ''}`}>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>
                {item.icon}
              </div>
              <div>
                <p className="stat-card-value">{item.value}</p>
                <p className="stat-card-label">{item.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Por projeto */}
        <div className="card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-800">Status por Projeto</h2>
            <Link to="/admin/relatorios" className="text-xs text-primary-600 font-medium hover:underline">
              Relatórios completos
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Projeto</th>
                  <th>Colaboradores</th>
                  <th>Pendentes</th>
                  <th>Dias usados / Total</th>
                  <th>Programados</th>
                </tr>
              </thead>
              <tbody>
                {projectStats.map((p: {
                  id: string
                  code: string
                  name: string
                  employees: number
                  pendingCount: number
                  usedDays: number
                  totalDays: number
                  programmedPct: number
                }) => {
                  const countryCode = p.code.split('-')[0]
                  const flag = COUNTRY_FLAGS[countryCode] || '🌎'
                  return (
                    <tr key={p.id}>
                      <td>
                        <div>
                          <p className="font-medium">{flag} {p.name}</p>
                          <p className="text-xs text-slate-400">{p.code}</p>
                        </div>
                      </td>
                      <td className="font-medium text-slate-800">{p.employees}</td>
                      <td>
                        {p.pendingCount > 0 ? (
                          <span className="badge badge-pending">{p.pendingCount}</span>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                      <td>
                        <span className="text-slate-700">{p.usedDays}</span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="text-slate-500">{p.totalDays} dias</span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2 min-w-[100px]">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${p.programmedPct > 80 ? 'bg-emerald-500' : p.programmedPct > 40 ? 'bg-amber-400' : 'bg-red-400'}`}
                              style={{ width: `${Math.min(100, p.programmedPct)}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-500 shrink-0">{p.programmedPct}%</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Gráfico de solicitações por mês */}
        {data?.requestsByMonth && data.requestsByMonth.length > 0 && (
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp size={16} className="text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-800">Solicitações por Mês</h2>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data.requestsByMonth}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {data.requestsByMonth.map((_: unknown, i: number) => (
                    <Cell key={i} fill={i % 2 === 0 ? '#6366f1' : '#818cf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Links rápidos */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { to: '/admin/usuarios', label: 'Gerenciar Usuários', icon: <Users size={18} />, color: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-100' },
            { to: '/admin/projetos', label: 'Configurar Projetos', icon: <Briefcase size={18} />, color: 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-100' },
            { to: '/admin/relatorios', label: 'Ver Relatórios', icon: <TrendingUp size={18} />, color: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-100' },
            { to: '/admin/relatorios?tab=risk', label: 'Colaboradores em Risco', icon: <AlertTriangle size={18} />, color: 'bg-red-50 hover:bg-red-100 text-red-700 border-red-100' },
          ].map((item, i) => (
            <Link key={i} to={item.to} className={`flex items-center gap-3 p-4 rounded-xl border transition-colors ${item.color}`}>
              {item.icon}
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
