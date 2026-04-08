import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation } from '@tanstack/react-query'
import { UserPlus, Info, BadgeCheck, Users, Loader2 } from 'lucide-react'
import api from '@/api/client'
import { toast } from '@/components/shared/Toast'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

const schema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  confirmPassword: z.string(),
  projectId: z.string().min(1, 'Selecione o projeto'),
  managerId: z.string().optional(),
  hireDate: z.string().min(1, 'Data de admissão obrigatória'),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Senhas não coincidem',
  path: ['confirmPassword'],
})

type FormData = z.infer<typeof schema>

function getEidFromEmail(email: string): string {
  return email.split('@')[0].toLowerCase()
}

interface GraphResult {
  configured: boolean
  found?: boolean
  user?: { displayName: string; jobTitle?: string; department?: string }
  manager?: { displayName: string; mail: string; jobTitle?: string } | null
  systemManager?: { id: string; firstName: string; lastName: string; enterpriseId: string } | null
}

export function RegisterPage() {
  const [done, setDone] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [registeredEid, setRegisteredEid] = useState('')
  const [graphResult, setGraphResult] = useState<GraphResult | null>(null)
  const [graphLoading, setGraphLoading] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const email = watch('email') || ''
  const selectedProject = watch('projectId')
  const eidPreview = getEidFromEmail(email)

  // Busca gestor no Graph quando email corporativo é digitado
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!email.includes('@') || email.length < 6) { setGraphResult(null); return }

    debounceRef.current = setTimeout(async () => {
      setGraphLoading(true)
      try {
        const res = await api.get(`/auth/graph-lookup?email=${encodeURIComponent(email)}`).then(r => r.data) as GraphResult
        setGraphResult(res)
        // Auto-preenche gestor se encontrado no sistema
        if (res.found && res.systemManager) {
          setValue('managerId', res.systemManager.id)
        }
      } catch {
        setGraphResult(null)
      } finally {
        setGraphLoading(false)
      }
    }, 800)
  }, [email, setValue])

  const { data: projects = [] } = useQuery({
    queryKey: ['public-projects'],
    queryFn: () => api.get('/auth/projects').then(r => r.data),
  })

  const { data: managers = [] } = useQuery({
    queryKey: ['public-managers', selectedProject],
    queryFn: () => api.get(`/auth/managers/${selectedProject}`).then(r => r.data),
    enabled: !!selectedProject,
  })

  const registerMutation = useMutation({
    mutationFn: (data: Omit<FormData, 'confirmPassword'>) =>
      api.post('/auth/register', data).then(r => r.data),
    onSuccess: (res, vars) => {
      setRegisteredEmail(vars.email)
      setRegisteredEid(res.enterpriseId || getEidFromEmail(vars.email))
      setDone(true)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao realizar cadastro'
      toast.error(msg)
    },
  })

  const onSubmit = (data: FormData) => {
    const { confirmPassword, ...rest } = data
    registerMutation.mutate(rest)
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md card p-8 text-center space-y-5">
          <div className="flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              <BadgeCheck size={32} />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Cadastro enviado!</h2>
            <p className="text-sm text-slate-500 mt-2">
              Conta criada para <span className="font-semibold text-slate-700">{registeredEmail}</span>
            </p>
          </div>
          <div className="p-4 bg-amber-50 rounded-xl border border-amber-100 text-left space-y-2">
            <p className="text-xs font-semibold text-amber-700">Aguardando aprovação</p>
            <p className="text-sm text-amber-800 text-center py-1">
              Seu acesso será liberado pelo administrador em breve.
            </p>
          </div>
          <div className="p-4 bg-primary-50 rounded-xl border border-primary-100 text-left space-y-2">
            <p className="text-xs font-semibold text-primary-700">Seu ID de acesso:</p>
            <p className="text-2xl font-mono font-bold text-primary-800 text-center py-2">{registeredEid}</p>
            <p className="text-xs text-primary-600 text-center">Guarde este ID — você vai precisar para fazer login</p>
          </div>
          <Link to="/login" className="btn-primary w-full">Ir para o login</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white font-bold">A</div>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Criar conta</h1>
          <p className="text-slate-500 text-sm mt-1">Preencha seus dados para solicitar acesso</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card p-6 space-y-4">

          {/* Email */}
          <div>
            <label className="label">Email corporativo *</label>
            <input
              {...register('email')}
              type="email"
              className={`input ${errors.email ? 'input-error' : ''}`}
              placeholder="seunome@empresa.com"
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>

          {/* EID preview */}
          {eidPreview && email.includes('@') && (
            <div className="flex items-center gap-2 p-3 bg-primary-50 border border-primary-100 rounded-xl">
              <Info size={14} className="text-primary-500 shrink-0" />
              <div className="text-xs text-primary-700">
                <span className="font-medium">Seu ID de acesso será: </span>
                <span className="font-mono font-bold">{eidPreview}</span>
                <span className="text-primary-400 ml-1">(use para fazer login)</span>
              </div>
            </div>
          )}

          {/* Graph lookup result */}
          {graphLoading && (
            <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
              <Loader2 size={14} className="animate-spin shrink-0" />
              Buscando informações no diretório corporativo...
            </div>
          )}
          {!graphLoading && graphResult?.configured && graphResult.found && graphResult.manager && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl space-y-1.5">
              <div className="flex items-center gap-2">
                <Users size={14} className="text-emerald-600 shrink-0" />
                <p className="text-xs font-semibold text-emerald-700">Gestor encontrado no diretório corporativo</p>
              </div>
              <p className="text-sm font-medium text-emerald-900">{graphResult.manager.displayName}</p>
              {graphResult.manager.jobTitle && (
                <p className="text-xs text-emerald-600">{graphResult.manager.jobTitle}</p>
              )}
              {graphResult.systemManager ? (
                <p className="text-xs text-emerald-600">✓ Vinculado automaticamente ao seu perfil</p>
              ) : (
                <p className="text-xs text-amber-600">⚠ Gestor ainda não cadastrado no sistema — um admin irá vinculá-lo</p>
              )}
            </div>
          )}
          {!graphLoading && graphResult?.configured && !graphResult.found && email.includes('@') && (
            <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
              <Info size={14} className="shrink-0" />
              Email não encontrado no diretório corporativo. Selecione o gestor manualmente.
            </div>
          )}

          {/* Senha */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Senha *</label>
              <input {...register('password')} type="password" className={`input ${errors.password ? 'input-error' : ''}`} placeholder="Mín. 8 caracteres" />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="label">Confirmar senha *</label>
              <input {...register('confirmPassword')} type="password" className={`input ${errors.confirmPassword ? 'input-error' : ''}`} placeholder="Repetir senha" />
              {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message}</p>}
            </div>
          </div>

          {/* Projeto */}
          <div>
            <label className="label">Projeto / Cliente *</label>
            <select {...register('projectId')} className={`input ${errors.projectId ? 'input-error' : ''}`}>
              <option value="">Selecione o projeto...</option>
              {projects.map((p: { id: string; name: string; code: string }) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {errors.projectId && <p className="text-red-500 text-xs mt-1">{errors.projectId.message}</p>}
          </div>

          {/* Gestor */}
          {selectedProject && (
            <div>
              <label className="label">Gestor <span className="text-slate-400">(opcional)</span></label>
              <select {...register('managerId')} className="input">
                <option value="">Selecione seu gestor...</option>
                {managers.map((m: { id: string; firstName: string; lastName: string; department?: string }) => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}{m.department ? ` — ${m.department}` : ''}
                  </option>
                ))}
              </select>
              {managers.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">Nenhum gestor disponível. Um admin irá vinculá-lo.</p>
              )}
            </div>
          )}

          {/* Data de admissão */}
          <div>
            <label className="label">Data de Admissão *</label>
            <input {...register('hireDate')} type="date" className={`input ${errors.hireDate ? 'input-error' : ''}`} />
            {errors.hireDate && <p className="text-red-500 text-xs mt-1">{errors.hireDate.message}</p>}
          </div>

          <button type="submit" disabled={registerMutation.isPending} className="btn-primary w-full py-3 mt-2">
            {registerMutation.isPending
              ? <><LoadingSpinner size="sm" /> Criando conta...</>
              : <><UserPlus size={16} /> Criar conta</>}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-4">
          Já tem conta?{' '}
          <Link to="/login" className="text-primary-600 font-medium hover:underline">Fazer login</Link>
        </p>
      </div>
    </div>
  )
}
