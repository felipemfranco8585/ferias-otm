import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Settings } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Modal } from '@/components/shared/Modal'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { toast } from '@/components/shared/Toast'
import api from '@/api/client'
import { COUNTRY_FLAGS, formatDate } from '@/utils/format'

interface Country {
  id: string
  code: string
  name: string
  annualVacationDays: number
  allowFractional: boolean
  minFractionDays: number
  maxFractions: number
  currency: string
  active: boolean
  _count?: { users: number }
  publicHolidays?: Array<{ id: string; date: string; name: string; isNational: boolean }>
}

export function CountriesPage() {
  const qc = useQueryClient()
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null)
  const [newHoliday, setNewHoliday] = useState({ date: '', name: '' })

  const { data: countries, isLoading } = useQuery({
    queryKey: ['countries', 'full'],
    queryFn: () => api.get('/countries').then(r => r.data as Country[]),
  })

  const addHolidayMutation = useMutation({
    mutationFn: ({ countryId, data }: { countryId: string; data: { date: string; name: string } }) =>
      api.post(`/countries/${countryId}/holidays`, { ...data, isNational: true }),
    onSuccess: () => {
      toast.success('Feriado adicionado!')
      qc.invalidateQueries({ queryKey: ['countries'] })
      setNewHoliday({ date: '', name: '' })
    },
  })

  const deleteHolidayMutation = useMutation({
    mutationFn: (holidayId: string) => api.delete(`/countries/holidays/${holidayId}`),
    onSuccess: () => {
      toast.success('Feriado removido!')
      qc.invalidateQueries({ queryKey: ['countries'] })
    },
  })

  const updateCountryMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Country> }) =>
      api.patch(`/countries/${id}`, data),
    onSuccess: () => {
      toast.success('País atualizado!')
      qc.invalidateQueries({ queryKey: ['countries'] })
    },
  })

  return (
    <AppShell title="Configuração de Países" subtitle="Gerencie parâmetros e feriados por país">
      {isLoading ? <PageLoader /> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {(countries || []).map((c: Country) => (
            <div key={c.id} className="card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{COUNTRY_FLAGS[c.code] || '🌎'}</span>
                  <div>
                    <p className="font-semibold text-slate-800">{c.name}</p>
                    <p className="text-xs text-slate-500">{c._count?.users || 0} colaboradores · {c.currency}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedCountry(c)}
                  className="btn-secondary btn-sm"
                >
                  <Settings size={13} /> Configurar
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 bg-slate-50 rounded-lg">
                  <p className="text-lg font-bold text-primary-600">{c.annualVacationDays}</p>
                  <p className="text-xs text-slate-500">dias/ano</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-lg">
                  <p className="text-lg font-bold text-slate-700">{c.maxFractions}</p>
                  <p className="text-xs text-slate-500">frações máx</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-lg">
                  <p className="text-lg font-bold text-slate-700">{c.minFractionDays}</p>
                  <p className="text-xs text-slate-500">dias mín/fração</p>
                </div>
              </div>

              <div className="text-xs text-slate-500">
                <span className="font-medium">Feriados cadastrados:</span>{' '}
                {c.publicHolidays?.length || 0}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal configurar país */}
      <Modal
        open={!!selectedCountry}
        onClose={() => setSelectedCountry(null)}
        title={`${COUNTRY_FLAGS[selectedCountry?.code || '']} ${selectedCountry?.name}`}
        size="lg"
      >
        {selectedCountry && (
          <div className="space-y-5">
            {/* Parâmetros */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Dias anuais de férias</label>
                <input
                  type="number"
                  defaultValue={selectedCountry.annualVacationDays}
                  className="input"
                  onBlur={e => updateCountryMutation.mutate({ id: selectedCountry.id, data: { annualVacationDays: Number(e.target.value) } })}
                />
              </div>
              <div>
                <label className="label">Mínimo de dias por fração</label>
                <input
                  type="number"
                  defaultValue={selectedCountry.minFractionDays}
                  className="input"
                  onBlur={e => updateCountryMutation.mutate({ id: selectedCountry.id, data: { minFractionDays: Number(e.target.value) } })}
                />
              </div>
              <div>
                <label className="label">Máximo de frações</label>
                <input
                  type="number"
                  defaultValue={selectedCountry.maxFractions}
                  className="input"
                  onBlur={e => updateCountryMutation.mutate({ id: selectedCountry.id, data: { maxFractions: Number(e.target.value) } })}
                />
              </div>
              <div>
                <label className="label">Permite fracionamento</label>
                <select
                  defaultValue={selectedCountry.allowFractional ? 'true' : 'false'}
                  className="input"
                  onChange={e => updateCountryMutation.mutate({ id: selectedCountry.id, data: { allowFractional: e.target.value === 'true' } })}
                >
                  <option value="true">Sim</option>
                  <option value="false">Não</option>
                </select>
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* Feriados */}
            <div>
              <h3 className="text-sm font-semibold text-slate-800 mb-3">Feriados Nacionais</h3>

              {/* Adicionar feriado */}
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
                  onClick={() => addHolidayMutation.mutate({ countryId: selectedCountry.id, data: newHoliday })}
                  disabled={!newHoliday.date || !newHoliday.name}
                  className="btn-primary btn-sm"
                >
                  <Plus size={13} />
                </button>
              </div>

              {/* Lista */}
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(selectedCountry.publicHolidays || []).map(h => (
                  <div key={h.id} className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-slate-50">
                    <span className="text-sm text-slate-600">{formatDate(h.date)} — {h.name}</span>
                    <button
                      onClick={() => deleteHolidayMutation.mutate(h.id)}
                      className="text-slate-400 hover:text-red-500 text-xs"
                    >
                      ✕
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
