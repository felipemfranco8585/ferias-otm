import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, AlertTriangle, BarChart3 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { reportsApi } from '@/api/reports'
import api from '@/api/client'
import { formatDate, COUNTRY_FLAGS, STATUS_LABELS } from '@/utils/format'

const tabs = [
  { id: 'vacations', label: 'Solicitações' },
  { id: 'balances', label: 'Saldos' },
  { id: 'risk', label: 'Risco Trabalhista' },
]

export function ReportsPage() {
  const [activeTab, setActiveTab] = useState('vacations')
  const [year, setYear] = useState(new Date().getFullYear())
  const [projectFilter, setProjectFilter] = useState('')

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  })

  const { data: vacationsReport, isLoading: loadingVac } = useQuery({
    queryKey: ['report', 'vacations', year, projectFilter],
    queryFn: () => reportsApi.vacations({ year, ...(projectFilter ? { projectId: projectFilter } : {}) }),
    enabled: activeTab === 'vacations',
  })

  const { data: balancesReport, isLoading: loadingBal } = useQuery({
    queryKey: ['report', 'balances', year, projectFilter],
    queryFn: () => reportsApi.balances({ year, ...(projectFilter ? { projectId: projectFilter } : {}) }),
    enabled: activeTab === 'balances',
  })

  const { data: atRiskReport, isLoading: loadingRisk } = useQuery({
    queryKey: ['report', 'risk', year, projectFilter],
    queryFn: () => reportsApi.atRisk({ year, ...(projectFilter ? { projectId: projectFilter } : {}) }),
    enabled: activeTab === 'risk',
  })

  const isLoading = loadingVac || loadingBal || loadingRisk

  const exportCSV = (data: unknown[], filename: string) => {
    if (!data.length) return
    const keys = Object.keys(data[0] as Record<string, unknown>)
    const rows = [keys.join(','), ...(data as Record<string, unknown>[]).map(row => keys.map(k => JSON.stringify(row[k] ?? '')).join(','))]
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AppShell title="Relatórios" subtitle="Análise e exportação de dados de férias">
      <div className="space-y-5">
        {/* Filtros */}
        <div className="card p-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-slate-700">Ano:</label>
            <select value={year} onChange={e => setYear(Number(e.target.value))} className="input w-auto text-sm py-1.5">
              {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-slate-700">Projeto:</label>
            <select value={projectFilter} onChange={e => setProjectFilter(e.target.value)} className="input w-auto text-sm py-1.5">
              <option value="">Todos</option>
              {(projects || []).map((p: { id: string; code: string; name: string }) => {
                const flag = COUNTRY_FLAGS[p.code.split('-')[0]] || '🌎'
                return <option key={p.id} value={p.id}>{flag} {p.name}</option>
              })}
            </select>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 w-fit">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                activeTab === tab.id ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Conteúdo */}
        {isLoading ? <PageLoader /> : (
          <div className="card overflow-hidden">
            {/* Ação exportar */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <BarChart3 size={14} />
                {tabs.find(t => t.id === activeTab)?.label}
                {' '}— {year}
              </p>
              <button
                onClick={() => {
                  const d = activeTab === 'vacations' ? vacationsReport : activeTab === 'balances' ? balancesReport : atRiskReport
                  exportCSV(d || [], `relatorio-${activeTab}-${year}.csv`)
                }}
                className="btn-secondary btn-sm"
              >
                <Download size={14} /> Exportar CSV
              </button>
            </div>

            {/* Tabela de Solicitações */}
            {activeTab === 'vacations' && (
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Colaborador</th>
                    <th>Projeto</th>
                    <th>Período</th>
                    <th>Dias</th>
                    <th>Tipo</th>
                    <th>Enviado</th>
                    <th>Status</th>
                    <th>Aprovador</th>
                  </tr>
                </thead>
                <tbody>
                  {(vacationsReport || []).map((r: {
                    id: string
                    employee: { firstName: string; lastName: string; project: { code: string; name: string } }
                    startDate: string
                    endDate: string
                    totalDays: number
                    type: string
                    submittedAt: string
                    status: string
                    approver?: { firstName: string; lastName: string } | null
                  }) => {
                    const countryCode = r.employee.project.code.split('-')[0]
                    return (
                      <tr key={r.id}>
                        <td className="font-medium">{r.employee.firstName} {r.employee.lastName}</td>
                        <td>{COUNTRY_FLAGS[countryCode] || '🌎'} {r.employee.project.name}</td>
                        <td>{formatDate(r.startDate)} — {formatDate(r.endDate)}</td>
                        <td className="font-semibold">{r.totalDays}d</td>
                        <td className="text-slate-500">{r.type}</td>
                        <td>{formatDate(r.submittedAt)}</td>
                        <td><StatusBadge status={r.status as 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'} /></td>
                        <td>{r.approver ? `${r.approver.firstName} ${r.approver.lastName}` : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}

            {/* Tabela de Saldos */}
            {activeTab === 'balances' && (
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Colaborador</th>
                    <th>Projeto</th>
                    <th>Total</th>
                    <th>Utilizados</th>
                    <th>Pendentes</th>
                    <th>Disponíveis</th>
                    <th>% Utilizado</th>
                  </tr>
                </thead>
                <tbody>
                  {(balancesReport || []).map((b: {
                    user: { enterpriseId: string; firstName: string; lastName: string; project: { code: string; name: string } }
                    totalDays: number
                    usedDays: number
                    pendingDays: number
                    carriedOverDays: number
                  }, i: number) => {
                    const available = b.totalDays + b.carriedOverDays - b.usedDays - b.pendingDays
                    const pct = b.totalDays > 0 ? Math.round((b.usedDays / b.totalDays) * 100) : 0
                    const countryCode = b.user.project.code.split('-')[0]
                    return (
                      <tr key={i}>
                        <td className="font-medium">{b.user.firstName} {b.user.lastName}</td>
                        <td>{COUNTRY_FLAGS[countryCode] || '🌎'} {b.user.project.name}</td>
                        <td>{b.totalDays}d</td>
                        <td className="text-blue-600 font-medium">{b.usedDays}d</td>
                        <td className="text-amber-600 font-medium">{b.pendingDays}d</td>
                        <td className={`font-semibold ${available < 5 ? 'text-red-500' : 'text-emerald-600'}`}>{available}d</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-primary-500 rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
                            </div>
                            <span className="text-xs">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}

            {/* Risco Trabalhista */}
            {activeTab === 'risk' && (
              <div>
                {(atRiskReport || []).length === 0 ? (
                  <div className="py-10 text-center text-sm text-emerald-600 font-medium">
                    Nenhum colaborador em situação de risco trabalhista!
                  </div>
                ) : (
                  <>
                    <div className="px-5 py-3 bg-red-50 border-b border-red-100 flex items-center gap-2">
                      <AlertTriangle size={14} className="text-red-600" />
                      <p className="text-xs text-red-700 font-medium">
                        {(atRiskReport || []).length} colaborador(es) sem férias programadas para {year}
                      </p>
                    </div>
                    <table className="table-base">
                      <thead>
                        <tr>
                          <th>Colaborador</th>
                          <th>Projeto</th>
                          <th>Admissão</th>
                          <th>Saldo Disponível</th>
                          <th>Situação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(atRiskReport || []).map((u: {
                          id: string
                          firstName: string
                          lastName: string
                          hireDate: string
                          project: { code: string; name: string }
                          vacationBalances?: { totalDays: number; usedDays: number; pendingDays: number; carriedOverDays: number }[]
                        }) => {
                          const balance = u.vacationBalances?.[0]
                          const available = balance
                            ? balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays
                            : 0
                          const countryCode = u.project?.code?.split('-')[0] || ''
                          return (
                            <tr key={u.id}>
                              <td className="font-medium">{u.firstName} {u.lastName}</td>
                              <td>{COUNTRY_FLAGS[countryCode] || '🌎'} {u.project?.name}</td>
                              <td>{formatDate(u.hireDate)}</td>
                              <td className="text-red-600 font-semibold">{available}d</td>
                              <td>
                                <span className="badge badge-rejected">
                                  <AlertTriangle size={10} /> Sem férias agendadas
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  )
}
