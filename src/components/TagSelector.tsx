'use client'

import { ANNOTATION_TAGS } from '@/lib/tags'
import { cn } from '@/lib/utils'

interface TagSelectorProps {
  value: string
  onChange: (tagId: string) => void
  className?: string
}

export function TagSelector({ value, onChange, className }: TagSelectorProps) {
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {ANNOTATION_TAGS.map((tag) => {
        const isSelected = value === tag.id
        return (
          <button
            key={tag.id}
            type="button"
            onClick={() => onChange(tag.id)}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg text-[11px] font-medium px-2.5 py-1 border transition-all duration-150',
              isSelected
                ? cn(tag.color, tag.textColor, tag.borderColor, 'shadow-sm ring-1 ring-black/5 dark:ring-white/5 scale-[1.02]')
                : 'bg-white dark:bg-slate-900/50 text-muted-foreground border-violet-100 dark:border-violet-800/20 hover:border-violet-300 dark:hover:border-violet-600/50 hover:bg-violet-50 dark:hover:bg-violet-900/30'
            )}
          >
            <span className="text-xs leading-none">{tag.icon}</span>
            {tag.label}
          </button>
        )
      })}
    </div>
  )
}