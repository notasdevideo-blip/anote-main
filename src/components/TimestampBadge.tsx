'use client'

import { cn } from '@/lib/utils'

interface TimestampBadgeProps {
  seconds: number
  onClick?: () => void
  className?: string
}

export function TimestampBadge({ seconds, onClick, className }: TimestampBadgeProps) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  const label = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`

  return (
    <button
      onClick={onClick}
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold transition-all duration-200',
        'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
        onClick && 'hover:bg-violet-200 dark:hover:bg-violet-800/50 cursor-pointer active:scale-95',
        className
      )}
    >
      <svg className="w-3 h-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
        <circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" strokeWidth={2} />
      </svg>
      {label}
    </button>
  )
}