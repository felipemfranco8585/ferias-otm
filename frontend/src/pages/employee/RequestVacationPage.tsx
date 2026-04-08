import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CalendarDays, Info, ArrowLeft } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader, LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { toast } from '@/components/shared/Toast'
import { vacationsApi } from '@/api/vacations'
import { formatDate } from '@/utils/format'
import { differenceInCalendarDays } from 'date-fns'

const schema = z.object({
  startDate: z.string().min(1, 'Data de início obrigatória'),
  endDate: z.string().min(1, 'Data de fim obrigatória'),
  type: z.enum(['ANNUAL', 'FRACTIONAL', 'COLLECTIVE', 'UNPAID']).default('ANNUAL'),
  reason: z.string().optional(),
}).refine(d => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
  message: 'Data final deve ser maior ou igual à inicial',
  path: ['endDate'],
})

type FormData = z.infer<typeof schema>

export function RequestVacationPage() {
  const navigate = useNavigate()
  const [estimatedDays, setEstimatedDays] = useState<number | null>(null)

  const { data: balance, isLoading: loadingBalance } = useQuery({
    queryKey: ['balance'],
    queryFn: () => vacationsApi.getBalance(),
  })

  const mutation = useMutation({
    mutationFn: (data: FormData) => vacationsApi.create(data),
    onSuccess: () => {
      toast.success('Solicitação enviada! Aguarde aprovação do gestor.')
      navigate('/minhas-ferias')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao criar solicitação'
      toast.error(msg)
    },
  })

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'ANNUAL' },
  })

  const startDate = watch('startDate')
  const endDate = watch('endDate')

  const handleDateChange = () => {
    if (startDate && endDate && endDate >= startDate) {
      const days = differenceInCalendarDays(new Date(endDate), new Date(startDate)) + 1
      // Estimativa simples: ~71% de dias úteis
      setEstimatedDays(Math.round(days * 0.71))
    }
  }

  if (loadingBalance) return <AppShell title="Nova Solicitação"><PageLoader /></AppShell>

  const available = balance
    ? balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays
    : 0

  return (
    <AppShell title="Nova Solicitação de Férias" subtitle="Preencha os dados para solicitar suas férias">
      <div className="max-w-2xl space-y-6">
        {/* Saldo disponível */}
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

        {/* Formulário */}
        <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="card p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Data de Início *</label>
              <input
                {...register('startDate')}
                type="date"
                min={new Date().toISOString().split('T')[0]}
                className={`input ${errors.startDate ? 'input-error' : ''}`}
                onChange={(e) => { register('startDate').onChange(e); setTimeout(handleDateChange, 50) }}
              />
              {errors.startDate && <p className="text-red-500 text-xs mt-1">{errors.startDate.message}</p>}
            </div>
            <div>
              <label className="label">Data de Fim *</label>
              <input
                {...register('endDate')}
                type="date"
                min={startDate || new Date().toISOString().split('T')[0]}
                className={`input ${errors.endDate ? 'input-error' : ''}`}
                onChange={(e) => { register('endDate').onChange(e); setTimeout(handleDateChange, 50) }}
              />
              {errors.endDate && <p className="text-red-500 text-xs mt-1">{errors.endDate.message}</p>}
            </div>
          </div>

          {/* Estimativa */}
          {estimatedDays !== null && startDate && endDate && endDate >= startDate && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-100 rounded-lg text-sm">
              <Info size={16} className="text-blue-500 shrink-0" />
              <p className="text-blue-700">
                Período: <strong>{formatDate(startDate)}</strong> a <strong>{formatDate(endDate)}</strong>
                {' '}· Estimativa: <strong>~{estimatedDays} dias úteis</strong>
                {' '}(o cálculo exato considera feriados)
              </p>
            </div>
          )}

          {estimatedDays !== null && estimatedDays > available && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-sm text-red-700">
              ⚠️ Atenção: a estimativa de dias solicitados ({estimatedDays}) pode exceder seu saldo disponível ({available} dias).
            </div>
          )}

          <div>
            <label className="label">Tipo de Férias *</label>
            <select {...register('type')} className="input">
              <option value="ANNUAL">Férias Anuais</option>
              <option value="FRACTIONAL">Férias Fracionadas</option>
              <option value="COLLECTIVE">Férias Coletivas</option>
              <option value="UNPAID">Licença Não Remunerada</option>
            </select>
          </div>

          <div>
            <label className="label">Observação <span className="text-slate-400">(opcional)</span></label>
            <textarea
              {...register('reason')}
              rows={3}
              className="input resize-none"
              placeholder="Informe detalhes adicionais se necessário..."
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn-secondary"
            >
              <ArrowLeft size={16} /> Voltar
            </button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
              {mutation.isPending ? <><LoadingSpinner size="sm" /> Enviando...</> : 'Enviar Solicitação'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  )
}
