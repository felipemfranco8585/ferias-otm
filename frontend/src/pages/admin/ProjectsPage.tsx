import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Settings, Briefcase, Trash2, Power } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Modal } from '@/components/shared/Modal'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { toast } from '@/components/shared/Toast'
import api from '@/api/client'
import { formatDate } from '@/utils/format'

interface Project {
  id: string
  code: string
  name: string
  country: string
  timezone: string
  annualVacationDays: number
  allowFractional: boolean
  minFractionDays: number
  maxFractions: number
  active: boolean
  _count?: { users: number }
  publicHolidays?: Array<{ id: string; date: string; name: string; isNational: boolean }>
}

const TIMEZONES = [
  { label: 'Brasil (Brasília)', value: 'America/Sao_Paulo' },
  { label: 'Brasil (Manaus)', value: 'America/Manaus' },
  { label: 'Argentina', value: 'America/Argentina/Buenos_Aires' },
  { label: 'Colômbia', value: 'America/Bogota' },
  { label: 'México (Cidade)', value: 'America/Mexico_City' },
  { label: 'Chile', value: 'America/Santiago' },
  { label: 'Peru', value: 'America/Lima' },
  { label: 'EUA (Nova York)', value: 'America/New_York' },
]

const COUNTRIES = [
  { label: '🇧🇷 Brasil', value: 'BR' },
  { label: '🇦🇷 Argentina', value: 'AR' },
  { label: '🇨🇴 Colômbia', value: 'CO' },
  { label: '🇲🇽 México', value: 'MX' },
  { label: '🇨🇱 Chile', value: 'CL' },
  { label: '🇵🇪 Peru', value: 'PE' },
  { label: '🌎 Outro', value: 'OTHER' },
]

const EMPTY_FORM = {
  name: '',
  code: '',
  country: 'BR',
  timezone: 'America/Sao_Paulo',
  annualVacationDays: 30,
  allowFractional: true,
  minFractionDays: 14,
  maxFractions: 3,
}

export function ProjectsPage() {
  const qc = useQueryClient()
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [newHoliday, setNewHoliday] = useState({ date: '', name: '' })
  const [form, setForm] = useState(EMPTY_FORM)

  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects', 'full'],
    queryFn: () => api.get('/projects?all=true').then(r => r.data as Project[]),
  })

  const createMutation = useMutation({
    mutationFn: (data: typeof EMPTY_FORM) => api.post('/projects', data),
    onSuccess: () => {
      toast.success('Projeto criado com sucesso!')
      qc.invalidateQueries({ queryKey: ['projects'] })
      setShowCreate(false)
      setForm(EMPTY_FORM)
    },
    onError: (e: { response?: { data?: { error?: string } } }) => {
      toast.error(e.response?.data?.error || 'Erro ao criar projeto')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Project> }) =>
      api.patch(`/projects/${id}`, data),
    onSuccess: () => {
      toast.success('Projeto atualizado!')
      qc.invalidateQueries({ queryKey: ['projects'] })
    },
    onError: () => toast.error('Erro ao atualizar projeto'),
  })

  const addHolidayMutation = useMutation({
    mutationFn: ({ projectId, data }: { projectId: string; data: { date: string; name: string } }) =>
      api.post(`/projects/${projectId}/holidays`, { ...data, isNational: true }),
    onSuccess: () => {
      toast.success('Feriado adicionado!')
      qc.invalidateQueries({ queryKey: ['projects'] })
      setNewHoliday({ date: '', name: '' })
    },
  })

  const deleteHolidayMutation = useMutation({
    mutationFn: (holidayId: string) => api.delete(`/projects/holidays/${holidayId}`),
    onSuccess: () => {
      toast.success('Feriado removido!')
      qc.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  const visibleProjects = showAll ? (projects || []) : (projects || []).filter((p: Project) => p.active)

  return (
    <AppShell title="Projetos / Clientes" subtitle="Gerencie projetos, parâmetros e feriados">
      {/* Header actions */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAll(v => !v)}
            className="btn-secondary btn-sm"
          >
            {showAll ? 'Ocultar inativos' : 'Mostrar todos'}
          </button>
          <span className="text-xs text-slate-500">{(projects || []).filter((p: Project) => p.active).length} ativos · {(projects || []).filter((p: Project) => !p.active).length} inativos</span>
        </div>
        <button onClick={() => { setForm(EMPTY_FORM); setShowCreate(true) }} className="btn-primary">
          <Plus size={15} /> Novo Projeto
        </button>
      </div>

      {isLoading ? <PageLoader /> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleProjects.map((p: Project) => (
            <div key={p.id} className={`card p-5 space-y-3 ${!p.active ? 'opacity-50' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-600 shrink-0">
                    <Briefcase size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.code} · {p._count?.users || 0} colaboradores</p>
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => updateMutation.mutate({ id: p.id, data: { active: !p.active } })}
                    title={p.active ? 'Desativar' : 'Ativar'}
                    className={`p-1.5 rounded-lg transition-colors ${p.active ? 'text-slate-400 hover:text-red-500 hover:bg-red-50' : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'}`}
                  >
                    <Power size={14} />
                  </button>
                  <button
                    onClick={() => setSelectedProject(p)}
                    className="btn-secondary btn-sm"
                  >
                    <Settings size={13} /> Configurar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 bg-slate-50 rounded-lg">
                  <p className="text-lg font-bold text-primary-600">{p.annualVacationDays}</p>
                  <p className="text-xs text-slate-500">dias/ano</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-lg">
                  <p className="text-lg font-bold text-slate-700">{p.maxFractions}</p>
                  <p className="text-xs text-slate-500">frações máx</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-lg">
                  <p className="text-lg font-bold text-slate-700">{p.minFractionDays}</p>
                  <p className="text-xs text-slate-500">dias mín/fração</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{p.country} · {p.publicHolidays?.length || 0} feriados</span>
                {!p.active && <span className="badge bg-slate-100 text-slate-500">Inativo</span>}
              </div>
            </div>
          ))}

          {visibleProjects.length === 0 && (
            <div className="col-span-full text-center py-16 text-slate-400">
              <Briefcase size={40} className="mx-auto mb-3 opacity-30" />
              <p>Nenhum projeto cadastrado</p>
              <button onClick={() => setShowCreate(true)} className="mt-3 btn-primary btn-sm">Criar primeiro projeto</button>
            </div>
          )}
        </div>
      )}

      {/* Modal: Criar projeto */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Novo Projeto / Cliente" size="md">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="label">Nome do projeto / cliente *</label>
              <input
                type="text"
                value={form.name}
                onChange={e => {
                  const name = e.target.value
                  const code = name.trim().split(/\s+/).map((w: string) => w[0] || '').join('').toUpperCase().slice(0, 8) || name.replace(/\s/g, '').toUpperCase().slice(0, 8)
                  setForm(f => ({ ...f, name, code }))
                }}
                className="input"
                placeholder="Ex: M Dias Branco, Oncoclinicas, Diebold"
              />
            </div>
            <div>
              <label className="label">País base</label>
              <select value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} className="input">
                {COUNTRIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="label">Fuso horário</label>
              <select value={form.timezone} onChange={e => setForm(f => ({ ...f, timezone: e.target.value }))} className="input">
                {TIMEZONES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Dias de férias/ano</label>
              <input type="number" min={1} max={60} value={form.annualVacationDays}
                onChange={e => setForm(f => ({ ...f, annualVacationDays: Number(e.target.value) }))} className="input" />
            </div>
            <div>
              <label className="label">Frações máximas</label>
              <input type="number" min={1} max={10} value={form.maxFractions}
                onChange={e => setForm(f => ({ ...f, maxFractions: Number(e.target.value) }))} className="input" />
            </div>
            <div>
              <label className="label">Dias mínimos por fração</label>
              <input type="number" min={1} max={30} value={form.minFractionDays}
                onChange={e => setForm(f => ({ ...f, minFractionDays: Number(e.target.value) }))} className="input" />
            </div>
            <div>
              <label className="label">Permite fracionamento</label>
              <select value={form.allowFractional ? 'true' : 'false'}
                onChange={e => setForm(f => ({ ...f, allowFractional: e.target.value === 'true' }))} className="input">
                <option value="true">Sim</option>
                <option value="false">Não</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowCreate(false)} className="btn-secondary">Cancelar</button>
            <button
              onClick={() => createMutation.mutate(form)}
              disabled={!form.name || createMutation.isPending}
              className="btn-primary"
            >
              {createMutation.isPending ? 'Criando...' : 'Criar Projeto'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal: Configurar projeto */}
      <Modal open={!!selectedProject} onClose={() => setSelectedProject(null)} title={selectedProject?.name || ''} size="lg">
        {selectedProject && (
          <div className="space-y-5">
            {/* Editar nome e código */}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="label">Nome</label>
                <input
                  type="text"
                  defaultValue={selectedProject.name}
                  className="input"
                  onBlur={e => updateMutation.mutate({ id: selectedProject.id, data: { name: e.target.value } })}
                />
              </div>
              <div>
                <label className="label">País</label>
                <select
                  defaultValue={selectedProject.country}
                  className="input"
                  onChange={e => updateMutation.mutate({ id: selectedProject.id, data: { country: e.target.value } })}
                >
                  {COUNTRIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Dias anuais de férias</label>
                <input type="number"
                  defaultValue={selectedProject.annualVacationDays}
                  className="input"
                  onBlur={e => updateMutation.mutate({ id: selectedProject.id, data: { annualVacationDays: Number(e.target.value) } })}
                />
              </div>
              <div>
                <label className="label">Mínimo de dias por fração</label>
                <input type="number"
                  defaultValue={selectedProject.minFractionDays}
                  className="input"
                  onBlur={e => updateMutation.mutate({ id: selectedProject.id, data: { minFractionDays: Number(e.target.value) } })}
                />
              </div>
              <div>
                <label className="label">Máximo de frações</label>
                <input type="number"
                  defaultValue={selectedProject.maxFractions}
                  className="input"
                  onBlur={e => updateMutation.mutate({ id: selectedProject.id, data: { maxFractions: Number(e.target.value) } })}
                />
              </div>
              <div>
                <label className="label">Permite fracionamento</label>
                <select
                  defaultValue={selectedProject.allowFractional ? 'true' : 'false'}
                  className="input"
                  onChange={e => updateMutation.mutate({ id: selectedProject.id, data: { allowFractional: e.target.value === 'true' } })}
                >
                  <option value="true">Sim</option>
                  <option value="false">Não</option>
                </select>
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* Feriados */}
            <div>
              <h3 className="text-sm font-semibold text-slate-800 mb-3">Feriados</h3>
              <div className="flex gap-2 mb-3">
                <input
                  type="date"
                  value={newHoliday.date}
                  onChange={e => setNewHoliday(p => ({ ...p, date: e.target.value }))}
                  className="input w-auto flex-1"
                />
                <input
                  type="text"
                  value={newHoliday.name}
                  onChange={e => setNewHoliday(p => ({ ...p, name: e.target.value }))}
                  className="input flex-1"
                  placeholder="Nome do feriado"
                />
                <button
                  onClick={() => addHolidayMutation.mutate({ projectId: selectedProject.id, data: newHoliday })}
                  disabled={!newHoliday.date || !newHoliday.name}
                  className="btn-primary btn-sm"
                >
                  <Plus size={13} />
                </button>
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {(selectedProject.publicHolidays || []).length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4">Nenhum feriado cadastrado</p>
                )}
                {(selectedProject.publicHolidays || []).map(h => (
                  <div key={h.id} className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-slate-50">
                    <span className="text-sm text-slate-600">{formatDate(h.date)} — {h.name}</span>
                    <button
                      onClick={() => deleteHolidayMutation.mutate(h.id)}
                      className="text-slate-300 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  )
}
