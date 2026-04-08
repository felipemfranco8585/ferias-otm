import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation } from '@tanstack/react-query'
import { UserPlus, ArrowLeft, Mail, Info } from 'lucide-react'
import api from '@/api/client'
import { toast } from '@/components/shared/Toast'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

const schema = z.object({
  firstName: z.string().min(2, 'Mínimo 2 caracteres'),
  lastName: z.string().min(2, 'Mínimo 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  confirmPassword: z.string(),
  role: z.enum(['EMPLOYEE', 'MANAGER'], { required_error: 'Selecione a função' }),
  projectId: z.string().min(1, 'Selecione o projeto'),
  managerId: z.string().optional(),
  department: z.string().optional(),
  position: z.string().optional(),
  hireDate: z.string().min(1, 'Data de admissão obrigatória'),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Senhas não coincidem',
  path: ['confirmPassword'],
})

type FormData = z.infer<typeof schema>

function generateEnterpriseId(firstName: string, lastName: string): string {
  const clean = (s: string) =>
    s.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '.')
      .replace(/[^a-z0-9.]/g, '')
  const f = clean(firstName)
  const l = clean(lastName)
  if (!f && !l) return ''
  if (!f) return l
  if (!l) return f
  return `${f}.${l}`
}

export function RegisterPage() {
  const navigate = useNavigate()
  const [done, setDone] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [previewId, setPreviewId] = useState('')

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'EMPLOYEE' },
  })

  const firstName = watch('firstName')
  const lastName = watch('lastName')
  const selectedProject = watch('projectId')
  const selectedRole = watch('role')

  useEffect(() => {
    setPreviewId(generateEnterpriseId(firstName || '', lastName || ''))
  }, [firstName, lastName])

  // Buscar projetos disponíveis
  const { data: projects = [] } = useQuery({
    queryKey: ['public-projects'],
    queryFn: () => api.get('/auth/projects').then(r => r.data),
  })

  // Buscar gestores do projeto selecionado (só para EMPLOYEE)
  const { data: managers = [] } = useQuery({
    queryKey: ['public-managers', selectedProject],
    queryFn: () => api.get(`/auth/managers/${selectedProject}`).then(r => r.data),
    enabled: !!selectedProject && selectedRole === 'EMPLOYEE',
  })

  const registerMutation = useMutation({
    mutationFn: (data: Omit<FormData, 'confirmPassword'>) =>
      api.post('/auth/register', data).then(r => r.data),
    onSuccess: (_, vars) => {
      setRegisteredEmail(vars.email)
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
              <Mail size={32} />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Verifique seu email!</h2>
            <p className="text-sm text-slate-500 mt-2">
              Enviamos um link de verificação para <span className="font-semibold text-slate-700">{registeredEmail}</span>
            </p>
          </div>
          <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 text-left space-y-2">
            <p className="text-xs font-semibold text-blue-700">Próximos passos:</p>
            <ol className="text-xs text-blue-600 space-y-1 list-decimal list-inside">
              <li>Abra o email que enviamos</li>
              <li>Clique em "Verificar Email"</li>
              <li>Sua conta será ativada automaticamente</li>
              <li>Faça login com o ID Accenture gerado</li>
            </ol>
          </div>
          <p className="text-xs text-slate-400">O link expira em 24 horas.</p>
          <Link to="/login" className="btn-primary w-full">
            Ir para o login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white font-bold">A</div>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Criar conta</h1>
          <p className="text-slate-500 text-sm mt-1">Preencha seus dados para solicitar acesso</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="card p-6 space-y-4">

          {/* Nome */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Nome *</label>
              <input {...register('firstName')} className={`input ${errors.firstName ? 'input-error' : ''}`} placeholder="Ana" />
              {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName.message}</p>}
            </div>
            <div>
              <label className="label">Sobrenome *</label>
              <input {...register('lastName')} className={`input ${errors.lastName ? 'input-error' : ''}`} placeholder="Silva" />
              {errors.lastName && <p className="text-red-500 text-xs mt-1">{errors.lastName.message}</p>}
            </div>
          </div>

          {/* ID Accenture (preview gerado automaticamente) */}
          {previewId && (
            <div className="flex items-center gap-2 p-3 bg-primary-50 border border-primary-100 rounded-xl">
              <Info size={14} className="text-primary-500 shrink-0" />
              <div className="text-xs text-primary-700">
                <span className="font-medium">ID Accenture gerado: </span>
                <span className="font-mono font-bold">{previewId}</span>
                <span className="text-primary-400 ml-1">(use para fazer login)</span>
              </div>
            </div>
          )}

          {/* Email */}
          <div>
            <label className="label">Email corporativo *</label>
            <input {...register('email')} type="email" className={`input ${errors.email ? 'input-error' : ''}`} placeholder="ana.silva@accenture.com" />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>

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

          {/* Função */}
          <div>
            <label className="label">Função *</label>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: 'EMPLOYEE', label: 'Funcionário', desc: 'Solicitar e acompanhar férias' },
                { value: 'MANAGER', label: 'Gestor', desc: 'Aprovar férias da equipe' },
              ].map(opt => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                    selectedRole === opt.value
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    {...register('role')}
                    type="radio"
                    value={opt.value}
                    className="mt-0.5 accent-primary-600"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{opt.label}</p>
                    <p className="text-xs text-slate-500">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
            {errors.role && <p className="text-red-500 text-xs mt-1">{errors.role.message}</p>}
          </div>

          {/* Projeto */}
          <div>
            <label className="label">Projeto *</label>
            <select {...register('projectId')} className={`input ${errors.projectId ? 'input-error' : ''}`}>
              <option value="">Selecione o projeto...</option>
              {projects.map((p: { id: string; name: string; code: string }) => (
                <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
              ))}
            </select>
            {errors.projectId && <p className="text-red-500 text-xs mt-1">{errors.projectId.message}</p>}
          </div>

          {/* Gestor — só aparece para EMPLOYEE */}
          {selectedProject && selectedRole === 'EMPLOYEE' && (
            <div>
              <label className="label">Gestor</label>
              <select {...register('managerId')} className="input">
                <option value="">Selecione seu gestor (opcional)...</option>
                {managers.map((m: { id: string; firstName: string; lastName: string; department?: string }) => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}{m.department ? ` — ${m.department}` : ''}
                  </option>
                ))}
              </select>
              {managers.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">Nenhum gestor disponível neste projeto. Um admin irá vinculá-lo.</p>
              )}
            </div>
          )}

          {/* Cargo e departamento */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Departamento</label>
              <input {...register('department')} className="input" placeholder="Tecnologia" />
            </div>
            <div>
              <label className="label">Cargo</label>
              <input {...register('position')} className="input" placeholder="Analista" />
            </div>
          </div>

          {/* Data de admissão */}
          <div>
            <label className="label">Data de Admissão *</label>
            <input {...register('hireDate')} type="date" className={`input ${errors.hireDate ? 'input-error' : ''}`} />
            {errors.hireDate && <p className="text-red-500 text-xs mt-1">{errors.hireDate.message}</p>}
          </div>

          <button type="submit" disabled={registerMutation.isPending} className="btn-primary w-full py-3 mt-2">
            {registerMutation.isPending ? <><LoadingSpinner size="sm" /> Criando conta...</> : <><UserPlus size={16} /> Criar conta</>}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-4">
          Já tem conta?{' '}
          <Link to="/login" className="text-primary-600 font-medium hover:underline">
            Fazer login
          </Link>
        </p>
      </div>
    </div>
  )
}
