import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Users, Clock, CheckCircle2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { PageLoader } from '@/components/shared/LoadingSpinner'
import { EmptyState } from '@/components/shared/EmptyState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { usersApi } from '@/api/users'
import { COUNTRY_FLAGS, formatDate } from '@/utils/format'
import { UserSummary, VacationRequest } from '@/types'

export function TeamPage() {
  const { data: team, isLoading } = useQuery({
    queryKey: ['team'],
    queryFn: usersApi.getTeam,
  })

  const members = (team as (UserSummary & {
    vacationBalances?: { year: number; totalDays: number; usedDays: number; pendingDays: number; carriedOverDays: number }[]
    vacationRequests?: VacationRequest[]
  })[]) || []

  return (
    <AppShell title="Minha Equipe" subtitle={`${members.length} colaboradores`}>
      {isLoading ? (
        <PageLoader />
      ) : members.length === 0 ? (
        <EmptyState
          title="Nenhum colaborador"
          description="Você ainda não possui membros na equipe"
          icon={<Users size={24} />}
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="table-base">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>País</th>
                <th>Cargo</th>
                <th>Saldo {new Date().getFullYear()}</th>
                <th>Disponível</th>
                <th>Próximas Férias</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => {
                const balance = member.vacationBalances?.[0]
                const available = balance
                  ? balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays
                  : null
                const nextVacation = member.vacationRequests?.[0]
                const flag = COUNTRY_FLAGS[member.project?.code?.split('-')[0] || ''] || '🌎'

                return (
                  <tr key={member.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700 font-semibold text-xs">
                          {member.firstName[0]}{member.lastName[0]}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{member.firstName} {member.lastName}</p>
                          <p className="text-xs text-slate-500">{member.enterpriseId}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="text-sm">{flag} {member.project?.name}</span>
                    </td>
                    <td className="text-slate-600">{member.position || '—'}</td>
                    <td className="text-slate-700">
                      {balance ? (
                        <div className="text-xs space-y-0.5">
                          <p>Total: <span className="font-medium">{balance.totalDays}d</span></p>
                          <p>Usado: <span className="text-blue-600 font-medium">{balance.usedDays}d</span></p>
                        </div>
                      ) : '—'}
                    </td>
                    <td>
                      {available !== null ? (
                        <span className={`font-semibold ${available < 5 ? 'text-red-500' : available < 10 ? 'text-amber-500' : 'text-emerald-600'}`}>
                          {available}d
                        </span>
                      ) : '—'}
                    </td>
                    <td>
                      {nextVacation ? (
                        <div className="text-xs space-y-0.5">
                          <p className="font-medium text-slate-700">
                            {formatDate(nextVacation.startDate)}
                          </p>
                          <p className="text-slate-400">{nextVacation.totalDays} dias úteis</p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Não programada</span>
                      )}
                    </td>
                    <td>
                      {nextVacation ? (
                        <StatusBadge status={nextVacation.status} />
                      ) : (
                        <span className="badge bg-slate-100 text-slate-500">Sem agendamento</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  )
}
