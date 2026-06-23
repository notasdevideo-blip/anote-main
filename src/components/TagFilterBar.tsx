'use client'

import { ANNOTATION_TAGS, getTagById } from '@/lib/tags'
import { cn } from '@/lib/utils'
import { Filter, X } from 'lucide-react'

interface TagFilterBarProps {
  selectedTag: string | null
  onSelectTag: (tagId: string | null) => void
  annotations: { category: string }[]
  className?: string
}

export function TagFilterBar({ selectedTag, onSelectTag, annotations, className }: TagFilterBarProps) {
  // Count annotations per tag
  const counts: Record<string, number> = {}
  for (const a of annotations) {
    counts[a.category] = (counts[a.category] || 0) + 1
  }

  // Only show tags that have annotations
  const activeTags = ANNOTATION_TAGS.filter((t) => counts[t.id] > 0)
  const totalAnnotations = annotations.length

  if (totalAnnotations === 0) return null

  const filteredCount = selectedTag
    ? annotations.filter((a) => a.category === selectedTag).length
    : totalAnnotations

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-violet-400" />
          <span className="text-xs font-medium text-foreground">Filter</span>
          <span className="text-[10px] text-muted-foreground">
            ({filteredCount} of {totalAnnotations})
          </span>
        </div>
        {selectedTag && (
          <button
            onClick={() => onSelectTag(null)}
            className="inline-flex items-center gap-1 text-[10px] text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-200 transition-colors"
          >
            <X className="w-3 h-3" />
            Clear
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {/* All button */}
        <button
          onClick={() => onSelectTag(null)}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg text-[11px] font-medium px-2.5 py-1 border transition-all duration-150',
            !selectedTag
              ? 'bg-violet-100 text-violet-700 border-violet-300 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700/50 shadow-sm'
              : 'bg-white dark:bg-slate-900/50 text-muted-foreground border-violet-100 dark:border-violet-800/20 hover:border-violet-200 dark:hover:border-violet-700/40'
          )}
        >
          All
          <span className="opacity-60">{totalAnnotations}</span>
        </button>

        {activeTags.map((tag) => {
          const isActive = selectedTag === tag.id
          return (
            <button
              key={tag.id}
              onClick={() => onSelectTag(isActive ? null : tag.id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg text-[11px] font-medium px-2.5 py-1 border transition-all duration-150',
                isActive
                  ? cn(tag.color, tag.textColor, tag.borderColor, 'shadow-sm ring-1 ring-black/5 dark:ring-white/5')
                  : 'bg-white dark:bg-slate-900/50 text-muted-foreground border-violet-100 dark:border-violet-800/20 hover:border-violet-300 dark:hover:border-violet-600/50 hover:bg-violet-50 dark:hover:bg-violet-900/30'
              )}
            >
              <span className="text-xs leading-none">{tag.icon}</span>
              {tag.shortLabel}
              <span className="opacity-60">{counts[tag.id]}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}