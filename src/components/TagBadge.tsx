'use client'

import { cn } from '@/lib/utils'
import { getTagById, type AnnotationTag } from '@/lib/tags'

interface TagBadgeProps {
  categoryId: string
  className?: string
  compact?: boolean
}

export function TagBadge({ categoryId, className, compact }: TagBadgeProps) {
  const tag = getTagById(categoryId)

  if (compact) {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-md text-[10px] font-semibold px-1.5 py-0.5',
          tag.color, tag.textColor, tag.borderColor, 'border',
          className
        )}
        title={tag.label}
      >
        {tag.shortLabel}
      </span>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-lg text-[11px] font-medium px-2 py-0.5 border',
        tag.color, tag.textColor, tag.borderColor,
        className
      )}
    >
      <span className="text-xs leading-none">{tag.icon}</span>
      {tag.label}
    </span>
  )
}