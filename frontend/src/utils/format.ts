import { format, parseISO, differenceInDays } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function formatDate(date: string | Date, fmt = 'dd/MM/yyyy') {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, fmt, { locale: ptBR })
}

export function formatDateTime(date: string | Date) {
  return formatDate(date, "dd/MM/yyyy 'às' HH:mm")
}

export function formatRelative(date: string | Date) {
  const d = typeof date === 'string' ? parseISO(date) : date
  const diff = differenceInDays(new Date(), d)
  if (diff === 0) return 'hoje'
  if (diff === 1) return 'ontem'
  if (diff < 7) return `há ${diff} dias`
  return formatDate(d)
}

export const ROLE_LABELS: Record<string, string> = {
  EMPLOYEE: 'Funcionário',
  MANAGER: 'Gestor',
  ADMIN: 'Gestor Operacional',
  SUPER_ADMIN: 'Administrador',
}

export const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
  CANCELLED: 'Cancelado',
}

export const TYPE_LABELS: Record<string, string> = {
  ANNUAL: 'Férias Anuais',
  FRACTIONAL: 'Férias Fracionadas',
  COLLECTIVE: 'Férias Coletivas',
  UNPAID: 'Licença Não Remunerada',
}

export const COUNTRY_FLAGS: Record<string, string> = {
  BR: '🇧🇷',
  AR: '🇦🇷',
  CO: '🇨🇴',
  MX: '🇲🇽',
  CL: '🇨🇱',
  PE: '🇵🇪',
}
