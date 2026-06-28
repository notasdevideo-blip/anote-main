'use client'

import { useState, useRef, useEffect } from 'react'
import { Users, ChevronDown, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'

export interface AnnotationUser {
  userId: string
  name: string
  count: number
}

interface AnnotationUserFilterProps {
  users: AnnotationUser[]
  selectedUserId: string | null
  onSelect: (userId: string | null) => void
}

export function AnnotationUserFilter({ users, selectedUserId, onSelect }: AnnotationUserFilterProps) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Only show filter when there are 2+ contributors
  if (users.length < 2) return null

  const selectedLabel = selectedUserId
    ? users.find((u) => u.userId === selectedUserId)?.name ?? t('userFilter.myAnnotations')
    : t('userFilter.allAnnotations')

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
          selectedUserId
            ? 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700/50'
            : 'bg-muted text-muted-foreground hover:bg-muted/80 border border-transparent'
        )}
      >
        <Users className="w-3 h-3" />
        <span className="max-w-[100px] truncate">{selectedLabel}</span>
        <ChevronDown className={cn('w-3 h-3 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-1 z-50 min-w-[180px] py-1 rounded-xl border border-violet-100 dark:border-violet-800/40 bg-white dark:bg-slate-900 shadow-lg shadow-violet-500/5 animate-in fade-in-0 zoom-in-95 duration-100">
          {/* All annotations */}
          <button
            onClick={() => { onSelect(null); setOpen(false) }}
            className={cn(
              'w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors',
              !selectedUserId
                ? 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300'
                : 'text-foreground hover:bg-muted'
            )}
          >
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5" />
              <span>{t('userFilter.allAnnotations')}</span>
            </div>
            <span className="text-muted-foreground tabular-nums">
              {users.reduce((s, u) => s + u.count, 0)}
            </span>
          </button>

          <div className="my-1 border-t border-border" />

          {users.map((u) => {
            const isMe = selectedUserId === u.userId
            return (
              <button
                key={u.userId}
                onClick={() => { onSelect(u.userId); setOpen(false) }}
                className={cn(
                  'w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors',
                  isMe
                    ? 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300'
                    : 'text-foreground hover:bg-muted'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center flex-shrink-0">
                    <span className="text-[9px] font-bold text-violet-700 dark:text-violet-300">
                      {u.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <span className="truncate">{u.name}</span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-muted-foreground tabular-nums">{u.count}</span>
                  {isMe && <Check className="w-3 h-3 text-violet-600 dark:text-violet-400" />}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}