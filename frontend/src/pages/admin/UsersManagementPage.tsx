import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Search, UserX, UserCheck, Key, Upload } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Modal } from '@/components/shared/Modal'
import { PageLoader, LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { EmptyState } from '@/components/shared/EmptyState'
import { toast } from '@/components/shared/Toast'
import { usersApi } from '@/api/users'
import api from '@/api/client'
import { ROLE_LABELS, COUNTRY_FLAGS, formatDate } from '@/utils/format'
import { UserSummary } from '@/types'
import { cn } from '@/utils/cn'

const userSchema = z.object({
  enterpriseId: z.string().min(3, 'Mínimo 3 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  firstName: z.string().min(1, 'Obrigatório'),
  lastName: z.string().min(1, 'Obrigatório'),
  role: z.enum(['EMPLOYEE', 'MANAGER', 'SUPER_ADMIN']).default('EMPLOYEE'),
  projectId: z.string().min(1, 'Selecione o projeto'),
  managerId: z.string().optional(),
  department: z.string().optional(),
  position: z.string().optional(),
  hireDate: z.string().min(1, 'Obrigatório'),
})

type UserFormData = z.infer<typeof userSchema>

export function UsersManagementPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage] = useState(1)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [resetTarget, setResetTarget] = useState<UserSummary | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  })

  const { data, isLoading } = useQuery({
    queryKey: ['users', page, search, projectFilter, roleFilter],
    queryFn: () => usersApi.list({ page, pageSize: 15, search: search || undefined, projectId: projectFilter || undefined, role: roleFilter || undefined }),
  })

  const { data: managers } = useQuery({
    queryKey: ['managers'],
    queryFn: () => usersApi.list({ role: 'MANAGER', pageSize: 100 }).then(r => r.users),
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: { role: 'EMPLOYEE' },
  })

  const createMutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      toast.success('Usuário criado com sucesso!')
      qc.invalidateQueries({ queryKey: ['users'] })
      setShowCreateModal(false)
      reset()
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao criar usuário'
      toast.error(msg)
    },
  })

  const toggleMutation = useMutation({
    mutationFn: usersApi.toggleActive,
    onSuccess: () => {
      toast.success('Status atualizado')
      qc.invalidateQueries({ queryKey: ['users'] })
    },
  })

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      usersApi.resetPassword(id, newPassword),
    onSuccess: () => {
      toast.success('Senha redefinida com sucesso!')
      setResetTarget(null)
      setNewPassword('')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao redefinir senha'
      toast.error(msg)
    },
  })

  // Upload CSV
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    try {
      await api.post('/users/bulk-import', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Importação concluída!')
      qc.invalidateQueries({ queryKey: ['users'] })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro na importação'
      toast.error(msg)
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const users: UserSummary[] = data?.users || []

  return (
    <AppShell title="Gerenciamento de Usuários" subtitle={`${data?.total || 0} usuários cadastrados`}>
      <div className="space-y-4">
        {/* Filtros e ações */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 flex-1 max-w-xs">
            <Search size={14} className="text-slate-400 shrink-0" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
              placeholder="Buscar usuário..."
              className="text-sm outline-none flex-1"
            />
          </div>

          <select
            value={projectFilter}
            onChange={e => { setProjectFilter(e.target.value); setPage(1) }}
            className="input w-auto text-sm py-2"
          >
            <option value="">Todos os projetos</option>
            {(projects || []).map((p: { id: string; code: string; name: string }) => {
              const flag = COUNTRY_FLAGS[p.code.split('-')[0]] || '🌎'
              return <option key={p.id} value={p.id}>{flag} {p.name}</option>
            })}
          </select>

          <select
            value={roleFilter}
            onChange={e => { setRoleFilter(e.target.value); setPage(1) }}
            className="input w-auto text-sm py-2"
          >
            <option value="">Todos os perfis</option>
            <option value="EMPLOYEE">Funcionário</option>
            <option value="MANAGER">Gestor</option>
            <option value="SUPER_ADMIN">Super Admin</option>
          </select>

          <div className="ml-auto flex gap-2">
            <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary btn-sm"
              title="Importar CSV"
            >
              <Upload size={14} /> Importar CSV
            </button>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary btn-sm">
              <Plus size={14} /> Novo Usuário
            </button>
          </div>
        </div>

        {/* Tabela */}
        <div className="card overflow-hidden">
          {isLoading ? (
            <PageLoader />
          ) : users.length === 0 ? (
            <EmptyState title="Nenhum usuário encontrado" />
          ) : (
            <table className="table-base">
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Projeto</th>
                  <th>Perfil</th>
                  <th>Gestor</th>
                  <th>Admissão</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const flag = COUNTRY_FLAGS[u.project?.code?.split('-')[0] || ''] || '🌎'
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-semibold text-xs',
                            u.active ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-500'
                          )}>
                            {u.firstName[0]}{u.lastName[0]}
                          </div>
                          <div>
                            <p className="font-medium text-slate-800">{u.firstName} {u.lastName}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="text-sm">{flag} {u.project?.name}</span>
                        <p className="text-xs text-slate-400">{u.project?.code}</p>
                      </td>
                      <td>
                        <span className={cn('badge', {
                          'bg-purple-50 text-purple-700 border-purple-100': u.role === 'SUPER_ADMIN',
                          'bg-blue-50 text-blue-700 border-blue-100': u.role === 'MANAGER',
                          'bg-slate-100 text-slate-600 border-slate-200': u.role === 'EMPLOYEE',
                        })}>
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="text-slate-500 text-sm">
                        {u.manager ? `${u.manager.firstName} ${u.manager.lastName}` : '—'}
                      </td>
                      <td className="text-slate-500 text-sm">{formatDate(u.hireDate)}</td>
                      <td>
                        <span className={cn('badge', u.active ? 'badge-approved' : 'badge-rejected')}>
                          {u.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => toggleMutation.mutate(u.id)}
                            className={cn('p-1.5 rounded-lg transition-colors', u.active ? 'text-slate-400 hover:text-red-500 hover:bg-red-50' : 'text-slate-400 hover:text-emerald-500 hover:bg-emerald-50')}
                            title={u.active ? 'Desativar' : 'Ativar'}
                          >
                            {u.active ? <UserX size={14} /> : <UserCheck size={14} />}
                          </button>
                          <button
                            onClick={() => { setResetTarget(u); setNewPassword('') }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                            title="Redefinir senha"
                          >
                            <Key size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}

          {/* Paginação */}
          {(data?.totalPages || 1) > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
              <p className="text-xs text-slate-500">{data?.total} usuários · Página {page}/{data?.totalPages}</p>
              <div className="flex gap-1">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary btn-sm px-2">‹</button>
                <button onClick={() => setPage(p => Math.min(data?.totalPages || 1, p + 1))} disabled={page === data?.totalPages} className="btn-secondary btn-sm px-2">›</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal criar usuário */}
      <Modal open={showCreateModal} onClose={() => { setShowCreateModal(false); reset() }} title="Novo Usuário" size="lg">
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">ID Accenture *</label>
              <input {...register('enterpriseId')} className={`input ${errors.enterpriseId ? 'input-error' : ''}`} placeholder="joao.silva" />
              {errors.enterpriseId && <p className="text-red-500 text-xs mt-1">{errors.enterpriseId.message}</p>}
            </div>
            <div>
              <label className="label">Email *</label>
              <input {...register('email')} type="email" className={`input ${errors.email ? 'input-error' : ''}`} placeholder="joao.silva@accenture.com" />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Nome *</label>
              <input {...register('firstName')} className={`input ${errors.firstName ? 'input-error' : ''}`} placeholder="João" />
              {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName.message}</p>}
            </div>
            <div>
              <label className="label">Sobrenome *</label>
              <input {...register('lastName')} className={`input ${errors.lastName ? 'input-error' : ''}`} placeholder="Silva" />
              {errors.lastName && <p className="text-red-500 text-xs mt-1">{errors.lastName.message}</p>}
            </div>
            <div>
              <label className="label">Senha inicial *</label>
              <input {...register('password')} type="password" className={`input ${errors.password ? 'input-error' : ''}`} placeholder="Mín. 8 caracteres" />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="label">Perfil *</label>
              <select {...register('role')} className="input">
                <option value="EMPLOYEE">Funcionário</option>
                <option value="MANAGER">Gestor</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="label">Projeto *</label>
              <select {...register('projectId')} className={`input ${errors.projectId ? 'input-error' : ''}`}>
                <option value="">Selecione...</option>
                {(projects || []).map((p: { id: string; code: string; name: string }) => {
                  const flag = COUNTRY_FLAGS[p.code.split('-')[0]] || '🌎'
                  return <option key={p.id} value={p.id}>{flag} {p.name}</option>
                })}
              </select>
              {errors.projectId && <p className="text-red-500 text-xs mt-1">{errors.projectId.message}</p>}
            </div>
            <div>
              <label className="label">Gestor</label>
              <select {...register('managerId')} className="input">
                <option value="">Sem gestor</option>
                {(managers || []).map((m: UserSummary) => (
                  <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Departamento</label>
              <input {...register('department')} className="input" placeholder="Tecnologia" />
            </div>
            <div>
              <label className="label">Cargo</label>
              <input {...register('position')} className="input" placeholder="Analista" />
            </div>
            <div className="col-span-2">
              <label className="label">Data de Admissão *</label>
              <input {...register('hireDate')} type="date" className={`input ${errors.hireDate ? 'input-error' : ''}`} />
              {errors.hireDate && <p className="text-red-500 text-xs mt-1">{errors.hireDate.message}</p>}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setShowCreateModal(false); reset() }} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={createMutation.isPending} className="btn-primary">
              {createMutation.isPending ? <><LoadingSpinner size="sm" /> Criando...</> : 'Criar Usuário'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal reset senha */}
      <Modal open={!!resetTarget} onClose={() => setResetTarget(null)} title="Redefinir Senha" size="sm">
        {resetTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Definir nova senha para <span className="font-semibold">{resetTarget.firstName} {resetTarget.lastName}</span>
            </p>
            <div>
              <label className="label">Nova Senha</label>
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className="input"
                placeholder="Mínimo 8 caracteres"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setResetTarget(null)} className="btn-secondary">Cancelar</button>
              <button
                onClick={() => resetPasswordMutation.mutate({ id: resetTarget.id, newPassword })}
                disabled={newPassword.length < 8 || resetPasswordMutation.isPending}
                className="btn-primary"
              >
                {resetPasswordMutation.isPending ? <LoadingSpinner size="sm" /> : <Key size={14} />}
                Redefinir
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  )
}
