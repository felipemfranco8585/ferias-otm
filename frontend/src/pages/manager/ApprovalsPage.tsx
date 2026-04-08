import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, XCircle, CalendarDays, User } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { EmptyState } from '@/components/shared/EmptyState'
import { Modal } from '@/components/shared/Modal'
import { toast } from '@/components/shared/Toast'
import { vacationsApi } from '@/api/vacations'
import { formatDate, TYPE_LABELS, COUNTRY_FLAGS } from '@/utils/format'
import { VacationRequest } from '@/types'

interface ReviewModal {
  request: VacationRequest
  action: 'APPROVED' | 'REJECTED'
}

export function ApprovalsPage() {
  const qc = useQueryClient()
  const [modal, setModal] = useState<ReviewModal | null>(null)
  const [comment, setComment] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')

  const { data: pending, isLoading } = useQuery({
    queryKey: ['vacations', 'pending'],
    queryFn: vacationsApi.getPending,
    refetchInterval: 30000,
  })

  const reviewMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status: 'APPROVED' | 'REJECTED'; comment?: string; rejectionReason?: string } }) =>
      vacationsApi.review(id, data),
    onSuccess: (_, vars) => {
      const msg = vars.data.status === 'APPROVED' ? 'Férias aprovadas com sucesso!' : 'Solicitação rejeitada'
      toast.success(msg)
      qc.invalidateQueries({ queryKey: ['vacations'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      setModal(null)
      setComment('')
      setRejectionReason('')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao revisar solicitação'
      toast.error(msg)
    },
  })

  const handleReview = () => {
    if (!modal) return
    reviewMutation.mutate({
      id: modal.request.id,
      data: {
        status: modal.action,
        comment,
        rejectionReason: modal.action === 'REJECTED' ? rejectionReason : undefined,
      },
    })
  }

  const requests: VacationRequest[] = pending || []

  return (
    <AppShell
      title="Aprovações Pendentes"
      subtitle={`${requests.length} solicitação${requests.length !== 1 ? 'ões' : ''} aguardando revisão`}
    >
      {isLoading ? (
        <PageLoader />
      ) : requests.length === 0 ? (
        <EmptyState
          title="Nenhuma aprovação pendente"
          description="Todas as solicitações da sua equipe foram revisadas"
          icon={<CheckCircle2 size={24} />}
        />
      ) : (
        <div className="space-y-3">
          {requests.map((req: VacationRequest) => {
            const flag = COUNTRY_FLAGS[req.employee.project?.code?.split('-')[0] || ''] || '🌎'
            return (
              <div key={req.id} className="card p-5 flex flex-col sm:flex-row items-start gap-4">
                {/* Avatar */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700 font-semibold text-sm">
                  {req.employee.firstName[0]}{req.employee.lastName[0]}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {flag} {req.employee.firstName} {req.employee.lastName}
                      </p>
                      <p className="text-xs text-slate-500">{req.employee.enterpriseId}</p>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <CalendarDays size={14} className="text-slate-400" />
                      <span>{formatDate(req.startDate)}</span>
                      <span className="text-slate-400">→</span>
                      <span>{formatDate(req.endDate)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-primary-700">{req.totalDays} dias úteis</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">{req.calendarDays} corridos</span>
                    </div>
                    <div className="text-slate-500">
                      {TYPE_LABELS[req.type] || req.type}
                    </div>
                  </div>

                  {req.reason && (
                    <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                      <span className="font-medium">Observação:</span> {req.reason}
                    </p>
                  )}

                  <p className="text-xs text-slate-400">
                    Enviado em {formatDate(req.submittedAt)}
                  </p>
                </div>

                {/* Ações */}
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => { setModal({ request: req, action: 'REJECTED' }); setComment(''); setRejectionReason('') }}
                    className="btn-danger btn-sm"
                  >
                    <XCircle size={14} /> Rejeitar
                  </button>
                  <button
                    onClick={() => { setModal({ request: req, action: 'APPROVED' }); setComment(''); setRejectionReason('') }}
                    className="btn-primary btn-sm"
                  >
                    <CheckCircle2 size={14} /> Aprovar
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal de revisão */}
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.action === 'APPROVED' ? '✅ Aprovar Férias' : '❌ Rejeitar Solicitação'}
        size="md"
      >
        {modal && (
          <div className="space-y-4">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm space-y-1">
              <p className="flex items-center gap-1.5 font-medium text-slate-700">
                <User size={14} />
                {modal.request.employee.firstName} {modal.request.employee.lastName}
              </p>
              <p className="text-slate-500">
                {formatDate(modal.request.startDate)} — {formatDate(modal.request.endDate)}
                {' '}· {modal.request.totalDays} dias úteis
              </p>
            </div>

            {modal.action === 'REJECTED' && (
              <div>
                <label className="label">Motivo da rejeição *</label>
                <textarea
                  rows={2}
                  className="input resize-none"
                  placeholder="Informe o motivo da rejeição..."
                  value={rejectionReason}
                  onChange={e => setRejectionReason(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="label">Comentário <span className="text-slate-400">(opcional)</span></label>
              <textarea
                rows={2}
                className="input resize-none"
                placeholder="Adicione um comentário para o colaborador..."
                value={comment}
                onChange={e => setComment(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setModal(null)} className="btn-secondary">Cancelar</button>
              <button
                onClick={handleReview}
                disabled={reviewMutation.isPending || (modal.action === 'REJECTED' && !rejectionReason)}
                className={modal.action === 'APPROVED' ? 'btn-primary' : 'btn-danger'}
              >
                {modal.action === 'APPROVED' ? '✅ Confirmar aprovação' : '❌ Confirmar rejeição'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  )
}
