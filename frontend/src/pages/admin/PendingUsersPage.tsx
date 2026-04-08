import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserCheck, Users, CheckSquare, Building2, Trash2, X } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader, LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { EmptyState } from '@/components/shared/EmptyState'
import { toast } from '@/components/shared/Toast'
import { usersApi } from '@/api/users'
import api from '@/api/client'
import { COUNTRY_FLAGS, formatDate } from '@/utils/format'
import { UserSummary } from '@/types'
import { cn } from '@/utils/cn'
import { useAuthStore } from '@/store/authStore'

const ROLE_OPTIONS = [
  { value: 'EMPLOYEE', label: 'Funcionário', color: 'bg-slate-100 text-slate-700' },
  { value: 'MANAGER', label: 'Gestor', color: 'bg-blue-100 text-blue-700' },
  { value: 'ADMIN', label: 'Gestor Operacional', color: 'bg-indigo-100 text-indigo-700' },
  { value: 'SUPER_ADMIN', label: 'Administrador', color: 'bg-purple-100 text-purple-700' },
]

export function PendingUsersPage() {
  const qc = useQueryClient()
  const { user: currentUser } = useAuthStore()
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN'

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pendingRoles, setPendingRoles] = useState<Record<string, string>>({})
  const [bulkLoading, setBulkLoading] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['users-pending'],
    queryFn: () => usersApi.list({ active: false, pageSize: 100 }),
    refetchInterval: 30000,
  })

  const { data: deletionData, isLoading: deletionLoading } = useQuery({
    queryKey: ['users-pending-deletion'],
    queryFn: () => usersApi.list({ pendingDeletion: true, pageSize: 100 }),
    refetchInterval: 30000,
    enabled: isSuperAdmin,
  })

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  })

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      api.patch(`/users/${id}`, { role }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users-pending'] }),
    onError: () => toast.error('Erro ao alterar função'),
  })

  const activateMutation = useMutation({
    mutationFn: (id: string) => usersApi.activate(id),
    onSuccess: () => {
      qc.refetchQueries({ queryKey: ['users-pending'] })
      qc.invalidateQueries({ queryKey: ['users-pending-count'] })
      qc.invalidateQueries({ queryKey: ['users'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao aprovar usuário'
      toast.error(msg)
    },
  })

  const confirmDeleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: () => {
      toast.success('Usuário excluído com sucesso')
      qc.invalidateQueries({ queryKey: ['users-pending-deletion'] })
      qc.invalidateQueries({ queryKey: ['users'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: () => toast.error('Erro ao excluir usuário'),
  })

  const cancelDeleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.cancelDeletion(id),
    onSuccess: () => {
      toast.success('Solicitação de exclusão cancelada')
      qc.invalidateQueries({ queryKey: ['users-pending-deletion'] })
      qc.invalidateQueries({ queryKey: ['users'] })
    },
    onError: () => toast.error('Erro ao cancelar solicitação'),
  })

  const handleRoleChange = (userId: string, role: string, currentRole: string) => {
    if (role === currentRole) return
    setPendingRoles(r => ({ ...r, [userId]: role }))
    updateRoleMutation.mutate({ id: userId, role })
  }

  const handleApprove = async (user: UserSummary) => {
    const role = pendingRoles[user.id] || user.role
    if (role !== user.role) {
      await api.patch(`/users/${user.id}`, { role })
    }
    activateMutation.mutate(user.id, {
      onSuccess: () => {
        toast.success(`${user.firstName} ${user.lastName} aprovado como ${ROLE_OPTIONS.find(r => r.value === role)?.label}!`)
        setSelected(prev => { const n = new Set(prev); n.delete(user.id); return n })
      },
    })
  }

  const handleBulkApprove = async () => {
    if (selected.size === 0) return
    setBulkLoading(true)
    const targets = pending.filter(u => selected.has(u.id))
    let ok = 0
    for (const u of targets) {
      try {
        const role = pendingRoles[u.id] || u.role
        if (role !== u.role) await api.patch(`/users/${u.id}`, { role })
        await usersApi.activate(u.id)
        ok++
      } catch (e) {
        toast.error(`Erro ao aprovar ${u.firstName}: ${(e as { response?: { data?: { error?: string } } })?.response?.data?.error || 'erro'}`)
      }
    }
    setBulkLoading(false)
    if (ok > 0) toast.success(`${ok} usuário(s) aprovado(s)!`)
    await qc.refetchQueries({ queryKey: ['users-pending'] })
    qc.invalidateQueries({ queryKey: ['users-pending-count'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    setSelected(new Set())
  }

  const toggleSelect = (id: string) =>
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const toggleAll = () => {
    if (selected.size === pending.length) setSelected(new Set())
    else setSelected(new Set(pending.map(u => u.id)))
  }

  const pending: UserSummary[] = data?.users || []
  const pendingDeletions: UserSummary[] = (deletionData?.users || []).filter(u => u.pendingDeletion)

  const totalPending = pending.length + pendingDeletions.length

  return (
    <AppShell
      title="Aprovação de Usuários"
      subtitle={`${totalPending} item${totalPending !== 1 ? 's' : ''} aguardando revisão`}
    >
      {isLoading && deletionLoading ? <PageLoader /> : (
        <div className="space-y-6">

          {/* ── Seção: Novos cadastros aguardando ativação ── */}
          {pending.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-700">Novos cadastros aguardando ativação</h2>
                <span className="ml-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold px-1">
                  {pending.length}
                </span>
              </div>

              {/* Barra de ações em massa */}
              <div className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl">
                <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={selected.size === pending.length && pending.length > 0}
                    onChange={toggleAll}
                    className="w-4 h-4 rounded accent-primary-600"
                  />
                  Selecionar todos ({pending.length})
                </label>
                {selected.size > 0 && (
                  <>
                    <span className="text-sm text-slate-400">{selected.size} selecionado(s)</span>
                    <button
                      onClick={handleBulkApprove}
                      disabled={bulkLoading}
                      className="btn-primary btn-sm ml-auto"
                    >
                      {bulkLoading ? <LoadingSpinner size="sm" /> : <CheckSquare size={14} />}
                      Aprovar {selected.size} selecionado(s)
                    </button>
                  </>
                )}
              </div>

              <div className="card overflow-hidden">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th className="w-8"></th>
                      <th>Usuário</th>
                      <th>Projeto</th>
                      <th>Admissão</th>
                      <th>Função</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map(u => {
                      const currentRole = pendingRoles[u.id] || u.role
                      const flag = COUNTRY_FLAGS[u.project?.code?.split('-')[0] || ''] || '🌎'
                      const isChecked = selected.has(u.id)

                      return (
                        <tr key={u.id} className={isChecked ? 'bg-primary-50' : ''}>
                          <td>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelect(u.id)}
                              className="w-4 h-4 rounded accent-primary-600"
                            />
                          </td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 font-semibold text-xs">
                                {u.firstName[0]}{u.lastName[0]}
                              </div>
                              <div>
                                <p className="font-medium text-slate-800">{u.firstName} {u.lastName}</p>
                                <p className="text-xs text-slate-500">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="text-sm">{flag} {u.project?.name || '—'}</span>
                          </td>
                          <td className="text-slate-500 text-sm">{formatDate(u.hireDate)}</td>
                          <td>
                            <div className="flex gap-1 flex-wrap">
                              {ROLE_OPTIONS.filter(r => r.value !== 'SUPER_ADMIN').map(opt => (
                                <button
                                  key={opt.value}
                                  onClick={() => handleRoleChange(u.id, opt.value, currentRole)}
                                  className={cn(
                                    'px-2 py-1 rounded-lg text-xs font-medium border-2 transition-all',
                                    currentRole === opt.value
                                      ? `${opt.color} border-current`
                                      : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300'
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td>
                            <button
                              onClick={() => handleApprove(u)}
                              disabled={activateMutation.isPending}
                              className="btn-primary btn-sm"
                            >
                              <UserCheck size={13} /> Aprovar
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-500 px-1">
                <div className="flex items-center gap-1.5">
                  <Building2 size={12} />
                  <span>Defina a função antes de aprovar — padrão é Funcionário</span>
                </div>
              </div>
            </div>
          )}

          {/* ── Seção: Solicitações de exclusão (somente Administrador) ── */}
          {isSuperAdmin && pendingDeletions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Trash2 size={16} className="text-red-500" />
                <h2 className="text-sm font-semibold text-slate-700">Solicitações de exclusão pendentes</h2>
                <span className="ml-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-100 text-red-700 text-[10px] font-bold px-1">
                  {pendingDeletions.length}
                </span>
              </div>

              <div className="card overflow-hidden border-red-100">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Usuário</th>
                      <th>Projeto</th>
                      <th>Perfil</th>
                      <th>Admissão</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingDeletions.map(u => {
                      const flag = COUNTRY_FLAGS[u.project?.code?.split('-')[0] || ''] || '🌎'
                      return (
                        <tr key={u.id} className="bg-red-50/30">
                          <td>
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-500 font-semibold text-xs">
                                {u.firstName[0]}{u.lastName[0]}
                              </div>
                              <div>
                                <p className="font-medium text-slate-800">{u.firstName} {u.lastName}</p>
                                <p className="text-xs text-slate-500">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="text-sm">{flag} {u.project?.name || '—'}</span>
                          </td>
                          <td>
                            <span className={cn('badge', {
                              'bg-indigo-50 text-indigo-700 border-indigo-100': u.role === 'ADMIN',
                              'bg-blue-50 text-blue-700 border-blue-100': u.role === 'MANAGER',
                              'bg-slate-100 text-slate-600 border-slate-200': u.role === 'EMPLOYEE',
                            })}>
                              {ROLE_OPTIONS.find(r => r.value === u.role)?.label || u.role}
                            </span>
                          </td>
                          <td className="text-slate-500 text-sm">{formatDate(u.hireDate)}</td>
                          <td>
                            <div className="flex gap-2">
                              <button
                                onClick={() => confirmDeleteMutation.mutate(u.id)}
                                disabled={confirmDeleteMutation.isPending}
                                className="btn-sm bg-red-600 hover:bg-red-700 text-white border-red-600 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                              >
                                <Trash2 size={12} /> Confirmar
                              </button>
                              <button
                                onClick={() => cancelDeleteMutation.mutate(u.id)}
                                disabled={cancelDeleteMutation.isPending}
                                className="btn-secondary btn-sm flex items-center gap-1"
                              >
                                <X size={12} /> Cancelar
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Estado vazio */}
          {pending.length === 0 && pendingDeletions.length === 0 && (
            <EmptyState
              title="Nenhum item pendente"
              description="Todos os cadastros e solicitações foram revisados"
              icon={<UserCheck size={24} />}
            />
          )}
        </div>
      )}
    </AppShell>
  )
}
