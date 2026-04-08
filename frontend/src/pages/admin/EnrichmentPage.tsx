import { useState, useRef } from 'react'
import { Upload, Download, CheckSquare, Square, Users, CalendarDays, Briefcase, Wallet, ChevronDown, ChevronUp, AlertCircle, CheckCircle2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { toast } from '@/components/shared/Toast'
import { useAuthStore } from '@/store/authStore'
import api from '@/api/client'
import { cn } from '@/utils/cn'

interface ImportResult {
  message: string
  created?: number
  updated?: number
  skipped?: number
  errors?: string[]
}

interface Section {
  id: string
  label: string
  description: string
  icon: React.ReactNode
  color: string
  endpoint: string
  superAdminOnly?: boolean
  template: { filename: string; rows: string[] }
}

const SECTIONS: Section[] = [
  {
    id: 'users',
    label: 'Usuários',
    description: 'Importar colaboradores em massa. EID e nome gerados automaticamente do email.',
    icon: <Users size={20} />,
    color: 'text-blue-600 bg-blue-50 border-blue-200',
    endpoint: '/users/bulk-import',
    template: {
      filename: 'modelo_usuarios.csv',
      rows: [
        '# EID e nome gerados automaticamente | password vazio = troca no 1º acesso',
        '# role: EMPLOYEE | MANAGER | ADMIN | SUPER_ADMIN | projectcode: código do projeto',
        'email,password,role,projectcode,department,position,hiredate,managerid',
        'joao.silva@accenture.com,,EMPLOYEE,BR-TI,Tecnologia,Analista Sênior,2022-03-01,',
        'maria.costa@accenture.com,Senha@2024,MANAGER,BR-TI,Projetos,Gerente de Projetos,2019-07-15,',
        'carlos.mendez@accenture.com,,EMPLOYEE,AR-FIN,Finanças,Analista Financeiro,2023-11-20,joao.silva',
      ],
    },
  },
  {
    id: 'vacation-balances',
    label: 'Saldos de Férias',
    description: 'Importar ou atualizar saldos de férias por colaborador e ano. Saldos existentes serão atualizados.',
    icon: <Wallet size={20} />,
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    endpoint: '/enrichment/vacation-balances',
    template: {
      filename: 'modelo_saldos_ferias.csv',
      rows: [
        '# Saldos de férias por colaborador | usedDays e carriedOverDays são opcionais (padrão 0)',
        'email,year,totalDays,usedDays,carriedOverDays',
        'joao.silva@accenture.com,2025,30,10,0',
        'maria.costa@accenture.com,2025,30,0,5',
        'carlos.mendez@accenture.com,2024,30,30,0',
        'carlos.mendez@accenture.com,2025,30,0,0',
      ],
    },
  },
  {
    id: 'holidays',
    label: 'Feriados',
    description: 'Importar calendário de feriados por projeto. Datas já cadastradas serão ignoradas.',
    icon: <CalendarDays size={20} />,
    color: 'text-amber-600 bg-amber-50 border-amber-200',
    endpoint: '/enrichment/holidays',
    template: {
      filename: 'modelo_feriados.csv',
      rows: [
        '# isNational: true=feriado nacional, false=regional | recurring: true=repete anualmente',
        'projectcode,date,name,isNational,recurring',
        'BR-TI,2025-01-01,Confraternização Universal,true,true',
        'BR-TI,2025-04-21,Tiradentes,true,true',
        'BR-TI,2025-09-07,Independência do Brasil,true,true',
        'AR-FIN,2025-01-01,Año Nuevo,true,true',
        'AR-FIN,2025-05-25,Revolución de Mayo,true,true',
      ],
    },
  },
  {
    id: 'projects',
    label: 'Projetos',
    description: 'Criar ou atualizar projetos. Projetos com mesmo código serão atualizados.',
    icon: <Briefcase size={20} />,
    color: 'text-purple-600 bg-purple-50 border-purple-200',
    endpoint: '/enrichment/projects',
    superAdminOnly: true,
    template: {
      filename: 'modelo_projetos.csv',
      rows: [
        '# country: ISO 2 letras | timezone: ex America/Sao_Paulo | annualVacationDays: padrão 30',
        'name,code,country,timezone,annualVacationDays,allowFractional,minFractionDays,maxFractions',
        'Accenture Brasil - TI,BR-TI,BR,America/Sao_Paulo,30,true,14,3',
        'Accenture Argentina - Finanças,AR-FIN,AR,America/Argentina/Buenos_Aires,21,true,7,3',
        'Accenture Colombia - Operações,CO-OPS,CO,America/Bogota,15,true,5,2',
      ],
    },
  },
]

interface SectionState {
  checked: boolean
  expanded: boolean
  loading: boolean
  result: ImportResult | null
}

export function EnrichmentPage() {
  const { user } = useAuthStore()
  const isSuperAdmin = user?.role === 'SUPER_ADMIN'

  const availableSections = SECTIONS.filter(s => !s.superAdminOnly || isSuperAdmin)

  const [sections, setSections] = useState<Record<string, SectionState>>(
    Object.fromEntries(availableSections.map(s => [s.id, { checked: false, expanded: false, loading: false, result: null }]))
  )

  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const toggle = (id: string) => {
    setSections(prev => ({
      ...prev,
      [id]: { ...prev[id], checked: !prev[id].checked, expanded: !prev[id].checked },
    }))
  }

  const toggleExpand = (id: string) => {
    setSections(prev => ({ ...prev, [id]: { ...prev[id], expanded: !prev[id].expanded } }))
  }

  const downloadTemplate = (section: Section) => {
    const csv = '\uFEFF' + section.template.rows.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = section.template.filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleUpload = async (section: Section, file: File) => {
    setSections(prev => ({ ...prev, [section.id]: { ...prev[section.id], loading: true, result: null } }))
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await api.post(section.endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setSections(prev => ({ ...prev, [section.id]: { ...prev[section.id], loading: false, result: res.data } }))
      toast.success(res.data.message || 'Importação concluída!')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro na importação'
      toast.error(msg)
      setSections(prev => ({ ...prev, [section.id]: { ...prev[section.id], loading: false } }))
    }
    // Reset file input
    const ref = fileRefs.current[section.id]
    if (ref) ref.value = ''
  }

  const checkedCount = Object.values(sections).filter(s => s.checked).length

  return (
    <AppShell
      title="Enriquecimento de Dados"
      subtitle="Selecione os tipos de dados que deseja importar"
    >
      <div className="space-y-4 max-w-3xl">

        {/* Instrução */}
        <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-700">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div className="flex-1">
            <p>Marque as categorias que deseja importar. Cada uma mostrará o modelo CSV e a área de upload.</p>
          </div>
          {checkedCount > 0 && (
            <button
              onClick={() => {
                availableSections
                  .filter(s => sections[s.id]?.checked)
                  .forEach(s => downloadTemplate(s))
              }}
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Download size={12} /> Baixar {checkedCount} modelo{checkedCount > 1 ? 's' : ''}
            </button>
          )}
        </div>

        {/* Seções */}
        {availableSections.map(section => {
          const state = sections[section.id]
          return (
            <div
              key={section.id}
              className={cn(
                'border rounded-xl overflow-hidden transition-all',
                state.checked ? 'border-slate-300 shadow-sm' : 'border-slate-200'
              )}
            >
              {/* Header da seção */}
              <div
                className={cn(
                  'flex items-center gap-4 p-4 cursor-pointer select-none',
                  state.checked ? 'bg-white' : 'bg-slate-50'
                )}
                onClick={() => toggle(section.id)}
              >
                {/* Checkbox */}
                <div className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors',
                  state.checked ? 'bg-primary-600 border-primary-600 text-white' : 'border-slate-300 bg-white'
                )}>
                  {state.checked && <CheckSquare size={12} />}
                </div>

                {/* Ícone */}
                <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border', section.color)}>
                  {section.icon}
                </div>

                {/* Texto */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800 text-sm">{section.label}</p>
                  <p className="text-xs text-slate-500 truncate">{section.description}</p>
                </div>

                {/* Expand toggle (só quando checked) */}
                {state.checked && (
                  <button
                    onClick={e => { e.stopPropagation(); toggleExpand(section.id) }}
                    className="text-slate-400 hover:text-slate-600 p-1"
                  >
                    {state.expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                )}
              </div>

              {/* Corpo expandido */}
              {state.checked && state.expanded && (
                <div className="border-t border-slate-100 p-4 bg-white space-y-4">
                  {/* Ações */}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => downloadTemplate(section)}
                      className="btn-secondary btn-sm flex items-center gap-1.5"
                    >
                      <Download size={13} /> Baixar modelo CSV
                    </button>
                    <input
                      ref={el => { fileRefs.current[section.id] = el }}
                      type="file"
                      accept=".csv"
                      className="hidden"
                      onChange={e => {
                        const file = e.target.files?.[0]
                        if (file) handleUpload(section, file)
                      }}
                    />
                    <button
                      onClick={() => fileRefs.current[section.id]?.click()}
                      disabled={state.loading}
                      className="btn-primary btn-sm flex items-center gap-1.5"
                    >
                      {state.loading
                        ? <><LoadingSpinner size="sm" /> Importando...</>
                        : <><Upload size={13} /> Importar CSV</>}
                    </button>
                  </div>

                  {/* Preview do template */}
                  <div className="rounded-lg bg-slate-50 border border-slate-200 overflow-hidden">
                    <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wide">Estrutura do CSV</span>
                    </div>
                    <div className="p-3 overflow-x-auto">
                      <pre className="text-[11px] font-mono text-slate-600 whitespace-pre">
                        {section.template.rows.join('\n')}
                      </pre>
                    </div>
                  </div>

                  {/* Resultado */}
                  {state.result && (
                    <div className={cn(
                      'rounded-lg border p-3 space-y-2',
                      (state.result.errors?.length ?? 0) > 0
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-emerald-50 border-emerald-200'
                    )}>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                        <p className="text-sm font-medium text-slate-700">{state.result.message}</p>
                      </div>
                      <div className="flex gap-4 text-xs text-slate-600">
                        {state.result.created !== undefined && (
                          <span className="text-emerald-700 font-medium">✓ {state.result.created} criados</span>
                        )}
                        {state.result.updated !== undefined && state.result.updated > 0 && (
                          <span className="text-blue-700 font-medium">↻ {state.result.updated} atualizados</span>
                        )}
                        {state.result.skipped !== undefined && state.result.skipped > 0 && (
                          <span className="text-slate-500">⊘ {state.result.skipped} ignorados</span>
                        )}
                      </div>
                      {state.result.errors && state.result.errors.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {state.result.errors.slice(0, 5).map((e, i) => (
                            <p key={i} className="text-xs text-amber-700 bg-amber-100 rounded px-2 py-1">{e}</p>
                          ))}
                          {state.result.errors.length > 5 && (
                            <p className="text-xs text-amber-600">+ {state.result.errors.length - 5} outros erros</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </AppShell>
  )
}
