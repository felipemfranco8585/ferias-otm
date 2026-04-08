import { RequestStatus } from '@/types'
import { STATUS_LABELS } from '@/utils/format'
import { cn } from '@/utils/cn'

interface Props {
  status: RequestStatus
  className?: string
}

const variants: Record<RequestStatus, string> = {
  PENDING: 'badge-pending',
  APPROVED: 'badge-approved',
  REJECTED: 'badge-rejected',
  CANCELLED: 'badge-cancelled',
}

const dots: Record<RequestStatus, string> = {
  PENDING: 'bg-amber-400',
  APPROVED: 'bg-emerald-400',
  REJECTED: 'bg-red-400',
  CANCELLED: 'bg-slate-400',
}

export function StatusBadge({ status, className }: Props) {
  return (
    <span className={cn(variants[status], className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', dots[status])} />
      {STATUS_LABELS[status]}
    </span>
  )
}
