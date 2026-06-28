'use client'

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, X } from 'lucide-react'
import { ANNOTATION_CATEGORIES, type CategoryDef } from '@/lib/categories'
import { cn } from '@/lib/utils'

interface CategoryPickerProps {
  value: string | null
  onChange: (categoryId: string | null) => void
  disabled?: boolean
}

export function CategoryPicker({ value, onChange, disabled }: CategoryPickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const selected = value ? ANNOTATION_CATEGORIES.find((c) => c.id === value) : null

  // Close on click outside
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all',
          selected
            ? `${selected.bgColor} ${selected.color} ${selected.borderColor}`
            : 'border-dashed border-violet-200 dark:border-violet-700 text-muted-foreground hover:border-violet-400 dark:hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-400',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        {selected ? (
          <>
            <span className="text-[11px]">{selected.icon}</span>
            <span>{selected.shortLabel}</span>
            {!disabled && (
              <span
                onClick={(e) => { e.stopPropagation(); onChange(null) }}
                className="ml-0.5 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
              >
                <X className="w-2.5 h-2.5" />
              </span>
            )}
          </>
        ) : (
          <>
            <span className="text-muted-foreground/60">+</span>
            <span>Tag</span>
          </>
        )}
        {!disabled && (
          <ChevronDown className={cn('w-3 h-3 transition-transform duration-150', open && 'rotate-180')} />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.95 }}
            transition={{ duration: 0.12 }}
            className="absolute left-0 top-full mt-1.5 w-48 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-xl shadow-violet-500/10 overflow-hidden z-50"
          >
            <div className="py-1">
              {ANNOTATION_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onChange(cat.id === value ? null : cat.id)
                    setOpen(false)
                  }}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors text-left',
                    value === cat.id
                      ? `${cat.bgColor} ${cat.color}`
                      : 'text-foreground hover:bg-violet-50 dark:hover:bg-violet-900/20'
                  )}
                >
                  <span className="text-sm flex-shrink-0">{cat.icon}</span>
                  <span className="flex-1">{cat.label}</span>
                  {value === cat.id && (
                    <div className="w-1.5 h-1.5 rounded-full bg-current" />
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}