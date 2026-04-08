import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { format, getDaysInMonth, startOfMonth, getDay, addMonths, subMonths } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { vacationsApi } from '@/api/vacations'
import { cn } from '@/utils/cn'

interface CalendarEvent {
  id: string
  startDate: string
  endDate: string
  status: string
  employee: { firstName: string; lastName: string }
}

export function TeamCalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth() + 1

  const { data: events, isLoading } = useQuery({
    queryKey: ['calendar', year, month],
    queryFn: () => vacationsApi.getCalendar(year, month),
  })

  const daysInMonth = getDaysInMonth(currentMonth)
  const firstDayOfWeek = getDay(startOfMonth(currentMonth))
  const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

  const getEventsForDay = (day: number): CalendarEvent[] => {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return ((events as CalendarEvent[]) || []).filter(e => {
      return dateStr >= e.startDate.split('T')[0] && dateStr <= e.endDate.split('T')[0]
    })
  }

  return (
    <AppShell title="Calendário da Equipe" subtitle="Visualize férias programadas da sua equipe">
      <div className="space-y-4">
        {/* Navegação do mês */}
        <div className="card p-4 flex items-center justify-between">
          <button onClick={() => setCurrentMonth(d => subMonths(d, 1))} className="btn-secondary btn-sm p-2">
            <ChevronLeft size={16} />
          </button>
          <h2 className="text-base font-semibold text-slate-800 capitalize">
            {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
          </h2>
          <button onClick={() => setCurrentMonth(d => addMonths(d, 1))} className="btn-secondary btn-sm p-2">
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Legenda */}
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-emerald-400" /> Aprovado</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-amber-400" /> Pendente</div>
        </div>

        {isLoading ? <PageLoader /> : (
          <div className="card overflow-hidden">
            {/* Header dos dias */}
            <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-100">
              {dayNames.map(d => (
                <div key={d} className="py-2 text-center text-xs font-semibold text-slate-500">{d}</div>
              ))}
            </div>

            {/* Dias */}
            <div className="grid grid-cols-7">
              {/* Dias vazios do início */}
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div key={`empty-${i}`} className="h-24 border-b border-r border-slate-100 bg-slate-50/50" />
              ))}

              {/* Dias do mês */}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const dayEvents = getEventsForDay(day)
                const isToday = new Date().getDate() === day &&
                  new Date().getMonth() === currentMonth.getMonth() &&
                  new Date().getFullYear() === currentMonth.getFullYear()

                return (
                  <div
                    key={day}
                    className={cn(
                      'h-24 border-b border-r border-slate-100 p-1.5 overflow-hidden',
                      isToday && 'bg-primary-50'
                    )}
                  >
                    <span className={cn(
                      'text-xs font-medium inline-flex h-5 w-5 items-center justify-center rounded-full',
                      isToday ? 'bg-primary-600 text-white' : 'text-slate-500'
                    )}>
                      {day}
                    </span>
                    <div className="mt-0.5 space-y-0.5">
                      {dayEvents.slice(0, 2).map(ev => (
                        <div
                          key={ev.id}
                          className={cn(
                            'text-[10px] px-1.5 py-0.5 rounded font-medium truncate',
                            ev.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          )}
                          title={`${ev.employee.firstName} ${ev.employee.lastName}`}
                        >
                          {ev.employee.firstName}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-[10px] text-slate-400 px-1">+{dayEvents.length - 2}</div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
