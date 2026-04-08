import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { CalendarDays, Info, ArrowLeft, Plus, Trash2, Scissors } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader, LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { toast } from '@/components/shared/Toast'
import { vacationsApi } from '@/api/vacations'
import { formatDate } from '@/utils/format'
import { differenceInCalendarDays } from 'date-fns'
import { cn } from '@/utils/cn'

interface Period {
  startDate: string
  endDate: string
}

function calcDays(start: string, end: string): number {
  if (!start || !end || end < start) return 0
  return differenceInCalendarDays(new Date(end), new Date(start)) + 1
}

function estimateWorkDays(calendarDays: number): number {
  return Math.round(calendarDays * 0.71)
}

export function RequestVacationPage() {
  const navigate = useNavigate()
  const today = new Date().toISOString().split('T')[0]

  const [isSplit, setIsSplit] = useState(false)
  const [reason, setReason] = useState('')

  // Modo simples
  const [simple, setSimple] = useState<Period>({ startDate: '', endDate: '' })

  // Modo parcelado
  const [periods, setPeriods] = useState<Period[]>([
    { startDate: '', endDate: '' },
  ])

  const { data: balance, isLoading: loadingBalance } = useQuery({
    queryKey: ['balance'],
    queryFn: () => vacationsApi.getBalance(),
  })

  const mutation = useMutation({
    mutationFn: async (requests: { startDate: string; endDate: string; type: string; reason?: string }[]) => {
      for (const req of requests) {
        await vacationsApi.create(req)
      }
    },
    onSuccess: () => {
      toast.success(isSplit ? 'Férias parceladas enviadas! Aguarde aprovação.' : 'Solicitação enviada! Aguarde aprovação.')
      navigate('/minhas-ferias')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao criar solicitação'
      toast.error(msg)
    },
  })

  if (loadingBalance) return <AppShell title="Nova Solicitação"><PageLoader /></AppShell>

  const available = balance
    ? balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays
    : 0

  // Cálculos modo simples
  const simpleDays = calcDays(simple.startDate, simple.endDate)
  const simpleWork = estimateWorkDays(simpleDays)

  // Cálculos modo parcelado
  const periodDays = periods.map(p => calcDays(p.startDate, p.endDate))
  const periodWork = periodDays.map(estimateWorkDays)
  const totalWork = periodWork.reduce((a, b) => a + b, 0)

  const addPeriod = () => {
    if (periods.length < 3) setPeriods([...periods, { startDate: '', endDate: '' }])
  }

  const removePeriod = (i: number) => {
    if (periods.length > 1) setPeriods(periods.filter((_, idx) => idx !== i))
  }

  const updatePeriod = (i: number, field: keyof Period, value: string) => {
    setPeriods(periods.map((p, idx) => idx === i ? { ...p, [field]: value } : p))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (isSplit) {
      const invalid = periods.some(p => !p.startDate || !p.endDate || p.endDate < p.startDate)
      if (invalid) { toast.error('Verifique as datas dos períodos'); return }
      if (totalWork > available) { toast.error(`Total estimado (${totalWork} dias) excede seu saldo (${available} dias)`); return }

      // Valida mínimo de 14 dias no maior período (CLT)
      const maxWork = Math.max(...periodWork)
      if (maxWork < 14) { toast.error('Um dos períodos deve ter no mínimo 14 dias úteis (CLT art. 134)'); return }

      mutation.mutate(periods.map(p => ({ startDate: p.startDate, endDate: p.endDate, type: 'FRACTIONAL', reason: reason || undefined })))
    } else {
      if (!simple.startDate || !simple.endDate || simple.endDate < simple.startDate) {
        toast.error('Verifique as datas'); return
      }
      if (simpleWork > available) { toast.error(`Estimativa (${simpleWork} dias) excede seu saldo (${available} dias)`); return }
      mutation.mutate([{ startDate: simple.startDate, endDate: simple.endDate, type: 'ANNUAL', reason: reason || undefined }])
    }
  }

  return (
    <AppShell title="Nova Solicitação de Férias" subtitle="Preencha os dados para solicitar suas férias">
      <div className="max-w-2xl space-y-6">

        {/* Saldo */}
        <div className="card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CalendarDays size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">Saldo Disponível {new Date().getFullYear()}</p>
              <p className="text-2xl font-bold text-emerald-600">{available} <span className="text-sm font-normal text-slate-500">dias</span></p>
            </div>
            <div className="ml-auto text-right text-xs text-slate-500 space-y-0.5">
              <p>Utilizados: <span className="font-medium text-slate-700">{balance?.usedDays || 0}</span></p>
              <p>Pendentes: <span className="font-medium text-amber-600">{balance?.pendingDays || 0}</span></p>
              <p>Total: <span className="font-medium text-slate-700">{balance?.totalDays || 0}</span></p>
            </div>
          </div>
        </div>

        {/* Toggle parcelamento */}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setIsSplit(false)}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 font-medium text-sm transition-all',
              !isSplit
                ? 'border-primary-500 bg-primary-50 text-primary-700'
                : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
            )}
          >
            <CalendarDays size={16} />
            Período único
          </button>
          <button
            type="button"
            onClick={() => setIsSplit(true)}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 font-medium text-sm transition-all',
              isSplit
                ? 'border-primary-500 bg-primary-50 text-primary-700'
                : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
            )}
          >
            <Scissors size={16} />
            Parcelar férias
            <span className="text-xs bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md">até 3x</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Modo simples */}
          {!isSplit && (
            <div className="card p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Data de Início *</label>
                  <input
                    type="date"
                    min={today}
                    value={simple.startDate}
                    onChange={e => setSimple(s => ({ ...s, startDate: e.target.value }))}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Data de Fim *</label>
                  <input
                    type="date"
                    min={simple.startDate || today}
                    value={simple.endDate}
                    onChange={e => setSimple(s => ({ ...s, endDate: e.target.value }))}
                    className="input"
                  />
                </div>
              </div>

              {simpleDays > 0 && (
                <div className={cn(
                  'flex items-center gap-2 p-3 rounded-lg text-sm border',
                  simpleWork > available
                    ? 'bg-red-50 border-red-100 text-red-700'
                    : 'bg-blue-50 border-blue-100 text-blue-700'
                )}>
                  <Info size={15} className="shrink-0" />
                  <p>
                    {formatDate(simple.startDate)} → {formatDate(simple.endDate)}
                    {' '}· <strong>~{simpleWork} dias úteis</strong>
                    {simpleWork > available && <span className="font-semibold"> — excede seu saldo!</span>}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Modo parcelado */}
          {isSplit && (
            <div className="space-y-3">
              <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg text-xs text-amber-800 flex gap-2">
                <Info size={14} className="shrink-0 mt-0.5" />
                <span>Conforme CLT art. 134: um período deve ter mínimo <strong>14 dias</strong>, os demais no mínimo <strong>5 dias</strong> cada.</span>
              </div>

              {periods.map((p, i) => {
                const days = periodWork[i]
                const over = totalWork > available
                return (
                  <div key={i} className="card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-700">
                        {i === 0 ? '1º Período' : i === 1 ? '2º Período' : '3º Período'}
                        {i === 0 && <span className="ml-2 text-xs font-normal text-slate-400">(mín. 14 dias)</span>}
                        {i > 0 && <span className="ml-2 text-xs font-normal text-slate-400">(mín. 5 dias)</span>}
                      </span>
                      {periods.length > 1 && (
                        <button type="button" onClick={() => removePeriod(i)} className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label">Início *</label>
                        <input
                          type="date"
                          min={today}
                          value={p.startDate}
                          onChange={e => updatePeriod(i, 'startDate', e.target.value)}
                          className="input"
                        />
                      </div>
                      <div>
                        <label className="label">Fim *</label>
                        <input
                          type="date"
                          min={p.startDate || today}
                          value={p.endDate}
                          onChange={e => updatePeriod(i, 'endDate', e.target.value)}
                          className="input"
                        />
                      </div>
                    </div>
                    {days > 0 && (
                      <p className={cn('text-xs', over ? 'text-red-600' : 'text-slate-500')}>
                        ~{days} dias úteis estimados
                      </p>
                    )}
                  </div>
                )
              })}

              {periods.length < 3 && (
                <button
                  type="button"
                  onClick={addPeriod}
                  className="w-full py-2.5 border-2 border-dashed border-slate-200 rounded-xl text-sm text-slate-500 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50 transition-all flex items-center justify-center gap-2"
                >
                  <Plus size={15} /> Adicionar {periods.length + 1}º período
                </button>
              )}

              {/* Total */}
              {totalWork > 0 && (
                <div className={cn(
                  'p-4 rounded-xl border text-sm flex items-center justify-between',
                  totalWork > available
                    ? 'bg-red-50 border-red-100 text-red-700'
                    : 'bg-emerald-50 border-emerald-100 text-emerald-700'
                )}>
                  <span>Total estimado:</span>
                  <span className="font-bold text-base">{totalWork} dias úteis {totalWork > available ? `(excede ${available} disponíveis)` : `de ${available} disponíveis`}</span>
                </div>
              )}
            </div>
          )}

          {/* Observação */}
          <div className="card p-5">
            <label className="label">Observação <span className="text-slate-400">(opcional)</span></label>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={2}
              className="input resize-none"
              placeholder="Informe detalhes adicionais se necessário..."
            />
          </div>

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              <ArrowLeft size={16} /> Voltar
            </button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
              {mutation.isPending
                ? <><LoadingSpinner size="sm" /> Enviando...</>
                : isSplit
                  ? `Enviar ${periods.length} período${periods.length > 1 ? 's' : ''}`
                  : 'Enviar Solicitação'
              }
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  )
}
