import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Search, UserX, UserCheck, Key, Upload, Trash2, CheckSquare, ShieldAlert, Download, Pencil, Info } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Modal } from '@/components/shared/Modal'
import { PageLoader, LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { EmptyState } from '@/components/shared/EmptyState'
import { toast } from '@/components/shared/Toast'
import { usersApi } from '@/api/users'
import api from '@/api/client'
import { ROLE_LABELS, COUNTRY_FLAGS, formatDate } from '@/utils/format'
import { UserSummary } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/utils/cn'

const userSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().optional().refine(v => !v || v.length >= 8, 'Mínimo 8 caracteres'),
  role: z.enum(['EMPLOYEE', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']).default('EMPLOYEE'),
  projectId: z.string().optional(),
  managerId: z.string().optional(),
  department: z.string().optional(),
  position: z.string().optional(),
  hireDate: z.string().min(1, 'Obrigatório'),
})

type UserFormData = z.infer<typeof userSchema>

const editSchema = z.object({
  firstName: z.string().min(1, 'Obrigatório'),
  lastName: z.string().min(1, 'Obrigatório'),
  role: z.enum(['EMPLOYEE', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']),
  projectId: z.string().optional(),
  managerId: z.string().optional(),
  department: z.string().optional(),
  position: z.string().optional(),
  hireDate: z.string().min(1, 'Obrigatório'),
})
type EditFormData = z.infer<typeof editSchema>

function EditUserForm({
  user, projects, managers, onSave, onCancel, saving,
}: {
  user: UserSummary
  projects: { id: string; code: string; name: string }[]
  managers: UserSummary[]
  onSave: (data: EditFormData) => void
  onCancel: () => void
  saving: boolean
}) {
  const { register, handleSubmit, watch, formState: { errors } } = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      projectId: user.projectId || '',
      managerId: user.managerId || '',
      department: user.department || '',
      position: user.position || '',
      hireDate: user.hireDate ? user.hireDate.substring(0, 10) : '',
    },
  })
  const role = watch('role')
  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Nome *</label>
          <input {...register('firstName')} className={`input ${errors.firstName ? 'input-error' : ''}`} />
          {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName.message}</p>}
        </div>
        <div>
          <label className="label">Sobrenome *</label>
          <input {...register('lastName')} className={`input ${errors.lastName ? 'input-error' : ''}`} />
          {errors.lastName && <p className="text-red-500 text-xs mt-1">{errors.lastName.message}</p>}
        </div>
        <div>
          <label className="label">Perfil *</label>
          <select {...register('role')} className="input">
            <option value="EMPLOYEE">Funcionário</option>
            <option value="MANAGER">Gestor</option>
            <option value="ADMIN">Gestor Operacional</option>
            <option value="SUPER_ADMIN">Administrador</option>
          </select>
        </div>
        <div>
          <label className="label">Projeto {role !== 'SUPER_ADMIN' ? '*' : <span className="text-slate-400 text-xs">(opcional)</span>}</label>
          <select {...register('projectId')} className="input">
            <option value="">Nenhum</option>
            {projects.map(p => {
              const flag = COUNTRY_FLAGS[p.code.split('-')[0]] || '🌎'
              return <option key={p.id} value={p.id}>{flag} {p.name}</option>
            })}
          </select>
        </div>
        <div>
          <label className="label">Gestor</label>
          <select {...register('managerId')} className="input">
            <option value="">Sem gestor</option>
            {managers.map(m => (
              <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Data de Admissão *</label>
          <input {...register('hireDate')} type="date" className={`input ${errors.hireDate ? 'input-error' : ''}`} />
          {errors.hireDate && <p className="text-red-500 text-xs mt-1">{errors.hireDate.message}</p>}
        </div>
        <div>
          <label className="label">Departamento</label>
          <input {...register('department')} className="input" placeholder="Tecnologia" />
        </div>
        <div>
          <label className="label">Cargo</label>
          <input {...register('position')} className="input" placeholder="Analista" />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="btn-secondary">Cancelar</button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? <LoadingSpinner size="sm" /> : 'Salvar alterações'}
        </button>
      </div>
    </form>
  )
}

export function UsersManagementPage() {
  const qc = useQueryClient()
  const currentUser = useAuthStore(s => s.user)
  const currentUserId = currentUser?.id
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN'
  const isAdminRole = currentUser?.role === 'ADMIN'
  const logout = useAuthStore(s => s.logout)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage] = useState(1)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [resetTarget, setResetTarget] = useState<UserSummary | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<UserSummary | null>(null)
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkLoading, setBulkLoading] = useState(false)
  const [editTarget, setEditTarget] = useState<UserSummary | null>(null)
  const [requestDeleteTarget, setRequestDeleteTarget] = useState<UserSummary | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const downloadCsvTemplate = () => {
    const rows = [
      // Linha de instrução (ignorada pelo parser pois começa com #)
      '# MODELO DE IMPORTAÇÃO — Férias OTM',
      '# EID e nome são gerados automaticamente a partir do email',
      '# password: deixe vazio para forçar troca de senha no 1º acesso',
      '# role: EMPLOYEE | MANAGER | ADMIN | SUPER_ADMIN',
      '# projectcode: código do projeto cadastrado (ex: BR-TI, AR-FIN)',
      '# hiredate: formato YYYY-MM-DD',
      '# managerid: EID do gestor (opcional)',
      '#',
      // Cabeçalho
      'email,password,role,projectcode,department,position,hiredate,managerid',
      // Exemplos
      'joao.silva@accenture.com,,EMPLOYEE,BR-TI,Tecnologia,Analista Sênior,2022-03-01,',
      'maria.costa@accenture.com,Senha@2024,MANAGER,BR-TI,Projetos,Gerente de Projetos,2019-07-15,',
      'carlos.mendez@accenture.com,,EMPLOYEE,AR-FIN,Finanças,Analista Financeiro,2023-11-20,joao.silva',
      'ana.lima@accenture.com,,ADMIN,CO-OPS,Operações,Gestora Operacional,2020-05-10,',
    ]
    const csv = rows.join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'modelo_importacao_usuarios.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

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

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: { role: 'EMPLOYEE' },
  })
  const watchedRole = watch('role')
  const watchedEmail = watch('email') || ''

  const createMutation = useMutation({
    mutationFn: (data: UserFormData) => usersApi.create({
      ...data,
      password: data.password || '',
      projectId: data.role === 'SUPER_ADMIN' ? undefined : data.projectId,
    }),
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

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: () => {
      toast.success('Usuário excluído com sucesso!')
      qc.invalidateQueries({ queryKey: ['users'] })
      setDeleteTarget(null)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao excluir usuário'
      toast.error(msg)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) => usersApi.update(id, {
      ...(data as Record<string, string>),
      projectId: data.role === 'SUPER_ADMIN' ? undefined : data.projectId as string | undefined,
    }),
    onSuccess: () => {
      toast.success('Usuário atualizado!')
      qc.invalidateQueries({ queryKey: ['users'] })
      setEditTarget(null)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao atualizar'
      toast.error(msg)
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

  const requestDeleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.requestDeletion(id),
    onSuccess: () => {
      toast.success('Solicitação de exclusão enviada para aprovação')
      setRequestDeleteTarget(null)
      qc.invalidateQueries({ queryKey: ['users'] })
    },
    onError: () => toast.error('Erro ao solicitar exclusão'),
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

  const toggleSelect = (id: string) =>
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const toggleAll = () => {
    if (selected.size === users.length) setSelected(new Set())
    else setSelected(new Set(users.map(u => u.id)))
  }

  const handleBulkToggle = async (activate: boolean) => {
    const targets = users.filter(u => selected.has(u.id) && u.active !== activate)
    if (targets.length === 0) { toast.error('Nenhum usuário para alterar'); return }
    setBulkLoading(true)
    let ok = 0
    for (const u of targets) {
      try { await usersApi.toggleActive(u.id); ok++ } catch { /* continua */ }
    }
    setBulkLoading(false)
    toast.success(`${ok} usuário(s) ${activate ? 'ativado(s)' : 'desativado(s)'}!`)
    qc.invalidateQueries({ queryKey: ['users'] })
    setSelected(new Set())
  }

  const bulkDeleteTargets = users.filter(u => selected.has(u.id) && u.id !== currentUserId)

  const handleBulkDelete = async () => {
    setBulkLoading(true)
    let ok = 0
    for (const u of bulkDeleteTargets) {
      try { await usersApi.delete(u.id); ok++ } catch { /* continua */ }
    }
    setBulkLoading(false)
    toast.success(`${ok} usuário(s) excluído(s)!`)
    qc.invalidateQueries({ queryKey: ['users'] })
    setSelected(new Set())
    setShowBulkDeleteModal(false)
    // Verifica se o usuário atual foi excluído
    try {
      await usersApi.me()
    } catch {
      logout()
      navigate('/login')
    }
  }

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
            <option value="ADMIN">Gestor Operacional</option>
            <option value="SUPER_ADMIN">Administrador</option>
          </select>

          <div className="ml-auto flex gap-2">
            {isSuperAdmin && (
              <>
                <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
                <button onClick={downloadCsvTemplate} className="btn-secondary btn-sm" title="Baixar modelo CSV">
                  <Download size={14} /> Modelo CSV
                </button>
                <button onClick={() => fileInputRef.current?.click()} className="btn-secondary btn-sm" title="Importar CSV">
                  <Upload size={14} /> Importar CSV
                </button>
                <button onClick={() => setShowCreateModal(true)} className="btn-primary btn-sm">
                  <Plus size={14} /> Novo Usuário
                </button>
              </>
            )}
          </div>
        </div>

        {/* Barra de ações em massa */}
        {selected.size > 0 && (
          <div className="flex items-center gap-3 p-3 bg-primary-50 border border-primary-100 rounded-xl">
            <CheckSquare size={15} className="text-primary-600" />
            <span className="text-sm font-medium text-primary-700">{selected.size} selecionado(s)</span>
            <div className="flex gap-2 ml-auto">
              <button
                onClick={() => handleBulkToggle(true)}
                disabled={bulkLoading}
                className="btn-primary btn-sm"
              >
                {bulkLoading ? <LoadingSpinner size="sm" /> : <UserCheck size={13} />}
                Ativar selecionados
              </button>
              <button
                onClick={() => handleBulkToggle(false)}
                disabled={bulkLoading}
                className="btn-secondary btn-sm text-red-600 hover:bg-red-50"
              >
                {bulkLoading ? <LoadingSpinner size="sm" /> : <UserX size={13} />}
                Desativar selecionados
              </button>
              {isSuperAdmin && (
                <button
                  onClick={() => setShowBulkDeleteModal(true)}
                  disabled={bulkLoading || bulkDeleteTargets.length === 0}
                  className="btn-secondary btn-sm text-red-700 hover:bg-red-50 border-red-200"
                >
                  <Trash2 size={13} />
                  Excluir selecionados
                </button>
              )}
            </div>
          </div>
        )}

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
                  <th className="w-8">
                    <input
                      type="checkbox"
                      checked={selected.size === users.length && users.length > 0}
                      onChange={toggleAll}
                      className="w-4 h-4 rounded accent-primary-600"
                    />
                  </th>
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
                    <tr key={u.id} className={cn(
                      u.pendingDeletion ? 'opacity-60 bg-red-50/40' : '',
                      selected.has(u.id) ? 'bg-primary-50' : ''
                    )}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.has(u.id)}
                          onChange={() => toggleSelect(u.id)}
                          className="w-4 h-4 rounded accent-primary-600"
                        />
                      </td>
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
                        {u.role === 'SUPER_ADMIN' ? (
                          <span className="text-xs text-slate-400 italic">Global</span>
                        ) : (
                          <>
                            <span className="text-sm">{flag} {u.project?.name || '—'}</span>
                            <p className="text-xs text-slate-400">{u.project?.code}</p>
                          </>
                        )}
                      </td>
                      <td>
                        <span className={cn('badge', {
                          'bg-purple-50 text-purple-700 border-purple-100': u.role === 'SUPER_ADMIN',
                          'bg-indigo-50 text-indigo-700 border-indigo-100': u.role === 'ADMIN',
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
                        {u.pendingDeletion ? (
                          <span className="badge bg-red-50 text-red-600 border-red-100">
                            Em exclusão...
                          </span>
                        ) : !u.active && !u.emailVerified ? (
                          <span className="badge bg-amber-50 text-amber-700 border-amber-100">
                            Pendente e-mail
                          </span>
                        ) : (
                          <span className={cn('badge', u.active ? 'badge-approved' : 'badge-rejected')}>
                            {u.active ? 'Ativo' : 'Inativo'}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setEditTarget(u)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title="Editar usuário"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => { setResetTarget(u); setNewPassword('') }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                            title="Redefinir senha"
                          >
                            <Key size={14} />
                          </button>
                          {u.id === currentUserId ? (
                            <span className="p-1.5 text-slate-300" title="Não é possível excluir sua própria conta">
                              <ShieldAlert size={14} />
                            </span>
                          ) : isSuperAdmin ? (
                            <button
                              onClick={() => setDeleteTarget(u)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Excluir usuário"
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : isAdminRole && u.role !== 'SUPER_ADMIN' ? (
                            <button
                              onClick={() => setRequestDeleteTarget(u)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-orange-50 transition-colors"
                              title="Solicitar exclusão (requer aprovação)"
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : null}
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
            <div className="col-span-2">
              <label className="label">Email corporativo *</label>
              <input {...register('email')} type="email" className={`input ${errors.email ? 'input-error' : ''}`} placeholder="joao.silva@accenture.com" />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
              {watchedEmail && watchedEmail.includes('@') && (
                <div className="flex items-center gap-2 mt-1.5 p-2 bg-primary-50 border border-primary-100 rounded-lg">
                  <Info size={12} className="text-primary-500 shrink-0" />
                  <p className="text-xs text-primary-700">
                    ID gerado: <span className="font-mono font-bold">{watchedEmail.split('@')[0].toLowerCase()}</span>
                    {' · '}Nome derivado automaticamente do email
                  </p>
                </div>
              )}
            </div>
            <div>
              <label className="label">Senha inicial <span className="text-slate-400 text-xs font-normal">(vazio = troca no 1º acesso)</span></label>
              <input {...register('password')} type="password" className={`input ${errors.password ? 'input-error' : ''}`} placeholder="Deixe vazio ou mín. 8 caracteres" />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="label">Perfil *</label>
              <select {...register('role')} className="input">
                <option value="EMPLOYEE">Funcionário</option>
                <option value="MANAGER">Gestor</option>
                <option value="ADMIN">Gestor Operacional</option>
                <option value="SUPER_ADMIN">Administrador</option>
              </select>
            </div>
            <div>
              <label className="label">Projeto {watchedRole !== 'SUPER_ADMIN' ? '*' : <span className="text-slate-400 text-xs">(opcional para Administrador)</span>}</label>
              <select {...register('projectId')} className="input">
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

      {/* Modal exclusão em massa */}
      <Modal open={showBulkDeleteModal} onClose={() => setShowBulkDeleteModal(false)} title="Excluir Usuários" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Tem certeza que deseja excluir <span className="font-semibold">{bulkDeleteTargets.length} usuário(s)</span>?
          </p>
          <div className="max-h-40 overflow-y-auto space-y-1">
            {bulkDeleteTargets.map(u => (
              <div key={u.id} className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 rounded px-2 py-1">
                <span className="font-medium">{u.firstName} {u.lastName}</span>
                <span className="text-slate-400">{u.email}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg p-2">
            Esta ação é irreversível e remove todos os dados dos usuários selecionados.
          </p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowBulkDeleteModal(false)} className="btn-secondary">Cancelar</button>
            <button
              onClick={handleBulkDelete}
              disabled={bulkLoading}
              className="btn-primary bg-red-600 hover:bg-red-700 border-red-600"
            >
              {bulkLoading ? <LoadingSpinner size="sm" /> : <Trash2 size={14} />}
              {bulkLoading ? 'Excluindo...' : `Excluir ${bulkDeleteTargets.length}`}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal confirmar exclusão */}
      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Excluir Usuário" size="sm">
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Tem certeza que deseja excluir <span className="font-semibold">{deleteTarget.firstName} {deleteTarget.lastName}</span>?
              <br />
              <span className="text-red-600 text-xs">Esta ação é irreversível e remove todos os dados do usuário.</span>
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancelar</button>
              <button
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
                disabled={deleteMutation.isPending}
                className="btn-primary bg-red-600 hover:bg-red-700 border-red-600"
              >
                <Trash2 size={14} /> {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal solicitar exclusão (Gestor Operacional) */}
      <Modal open={!!requestDeleteTarget} onClose={() => setRequestDeleteTarget(null)} title="Excluir Usuário" size="sm">
        {requestDeleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Tem certeza que deseja excluir <span className="font-semibold">{requestDeleteTarget.firstName} {requestDeleteTarget.lastName}</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setRequestDeleteTarget(null)} className="btn-secondary">Cancelar</button>
              <button
                onClick={() => requestDeleteMutation.mutate(requestDeleteTarget.id)}
                disabled={requestDeleteMutation.isPending}
                className="btn-primary bg-red-600 hover:bg-red-700 border-red-600"
              >
                <Trash2 size={14} /> {requestDeleteMutation.isPending ? 'Enviando...' : 'Excluir'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal editar usuário */}
      {editTarget && (
        <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Editar: ${editTarget.firstName} ${editTarget.lastName}`} size="lg">
          <EditUserForm
            user={editTarget}
            projects={projects || []}
            managers={managers || []}
            onSave={(data) => updateMutation.mutate({ id: editTarget.id, data: data as Record<string, unknown> })}
            onCancel={() => setEditTarget(null)}
            saving={updateMutation.isPending}
          />
        </Modal>
      )}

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
