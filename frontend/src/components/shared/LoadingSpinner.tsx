import { cn } from '@/utils/cn'

interface Props {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

const sizes = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-10 h-10' }

export function LoadingSpinner({ className, size = 'md' }: Props) {
  return (
    <div className={cn('animate-spin rounded-full border-2 border-slate-200 border-t-primary-600', sizes[size], className)} />
  )
}

export function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  )
}
