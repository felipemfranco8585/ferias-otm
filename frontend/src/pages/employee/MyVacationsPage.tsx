import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { EmptyState } from '@/components/shared/EmptyState'
import { Modal } from '@/components/shared/Modal'
import { toast } from '@/components/shared/Toast'
import { vacationsApi } from '@/api/vacations'
import { formatDate, TYPE_LABELS } from '@/utils/format'
import { VacationRequest } from '@/types'

export function MyVacationsPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [cancelTarget, setCancelTarget] = useState<VacationRequest | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['vacations', 'mine', page, statusFilter],
    queryFn: () => vacationsApi.list({ page, pageSize: 10, status: statusFilter || undefined }),
  })

  const cancelMutation = useMutation({
    mutationFn: (id: string) => vacationsApi.cancel(id),
    onSuccess: () => {
      toast.success('Solicitação cancelada com sucesso')
      qc.invalidateQueries({ queryKey: ['vacations'] })
      setCancelTarget(null)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao cancelar'
      toast.error(msg)
    },
  })

  const requests = data?.requests || []
  const totalPages = data?.totalPages || 1

  return (
    <AppShell title="Minhas Férias" subtitle="Histórico de solicitações de férias">
      <div className="space-y-4">
        {/* Filtros + ação */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {['', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map(s => (
              <button
                key={s}
                onClick={() => { setStatusFilter(s); setPage(1) }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === s
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {s === '' ? 'Todos' : s === 'PENDING' ? 'Pendente' : s === 'APPROVED' ? 'Aprovado' : s === 'REJECTED' ? 'Rejeitado' : 'Cancelado'}
              </button>
            ))}
          </div>
          <Link to="/solicitar" className="btn-primary btn-sm">
            <Plus size={14} /> Nova Solicitação
          </Link>
        </div>

        {/* Tabela */}
        <div className="card overflow-hidden">
          {isLoading ? (
            <PageLoader />
          ) : requests.length === 0 ? (
            <EmptyState
              title="Nenhuma solicitação"
              description="Você ainda não possui solicitações de férias"
              action={<Link to="/solicitar" className="btn-primary btn-sm"><Plus size={14} /> Nova Solicitação</Link>}
            />
          ) : (
            <table className="table-base">
              <thead>
                <tr>
                  <th>Período</th>
                  <th>Dias úteis</th>
                  <th>Tipo</th>
                  <th>Ano</th>
                  <th>Enviado em</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {requests.map((req: VacationRequest) => (
                  <tr key={req.id}>
                    <td>
                      <p className="font-medium text-slate-800">
                        {formatDate(req.startDate)} — {formatDate(req.endDate)}
                      </p>
                      <p className="text-xs text-slate-400">{req.calendarDays} dias corridos</p>
                    </td>
                    <td className="font-semibold text-slate-900">{req.totalDays}</td>
                    <td className="text-slate-600">{TYPE_LABELS[req.type] || req.type}</td>
                    <td className="text-slate-600">{req.year}</td>
                    <td className="text-slate-500">{formatDate(req.submittedAt)}</td>
                    <td><StatusBadge status={req.status} /></td>
                    <td>
                      {req.status === 'PENDING' && (
                        <button
                          onClick={() => setCancelTarget(req)}
                          className="text-slate-400 hover:text-red-500 transition-colors p-1"
                          title="Cancelar"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Paginação */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                Página {page} de {totalPages} · {data?.total} solicitações
              </p>
              <div className="flex gap-1">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary btn-sm p-1.5">
                  <ChevronLeft size={14} />
                </button>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-secondary btn-sm p-1.5">
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de cancelamento */}
      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Cancelar Solicitação" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Tem certeza que deseja cancelar a solicitação de{' '}
            <span className="font-semibold">
              {cancelTarget && `${formatDate(cancelTarget.startDate)} — ${formatDate(cancelTarget.endDate)}`}
            </span>?
          </p>
          <p className="text-xs text-slate-500 bg-amber-50 border border-amber-100 rounded-lg p-3">
            Os dias serão devolvidos ao seu saldo após o cancelamento.
          </p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setCancelTarget(null)} className="btn-secondary">Voltar</button>
            <button
              onClick={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
              disabled={cancelMutation.isPending}
              className="btn-danger"
            >
              Confirmar cancelamento
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  )
}
