'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play,
  Clock,
  Copy,
  Pencil,
  Trash2,
  Film,
  Link2,
  ListPlus,
  Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTimestamp } from '@/lib/api'

export interface ContextMenuAction {
  key: string
  label: string
  icon: React.ElementType
  onClick: () => void
  disabled?: boolean
  destructive?: boolean
  dividerAfter?: boolean
}

interface AnnotationContextMenuProps {
  x: number
  y: number
  onClose: () => void
  actions: ContextMenuAction[]
}

export function AnnotationContextMenu({ x, y, onClose, actions }: AnnotationContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [adjustedPos, setAdjustedPos] = useState({ x, y })

  // Adjust position to keep menu within viewport — use a callback ref to avoid setState in effect
  const measureRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const rect = node.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const adjX = Math.max(8, Math.min(x, vw - rect.width - 8))
    const adjY = Math.max(8, Math.min(y, vh - rect.height - 8))
    setAdjustedPos({ x: adjX, y: adjY })
  }, [x, y])

  // Merge refs: both measureRef (for positioning) and menuRef (for click-outside detection)
  const mergedRef = useCallback((node: HTMLDivElement | null) => {
    ;(menuRef as React.MutableRefObject<HTMLDivElement | null>).current = node
    measureRef(node)
  }, [measureRef])

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    // Use a small delay so the right-click itself doesn't close the menu
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handler)
    }, 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handler)
    }
  }, [onClose])

  // Close on scroll
  useEffect(() => {
    const handler = () => onClose()
    window.addEventListener('scroll', handler, true)
    return () => window.removeEventListener('scroll', handler, true)
  }, [onClose])

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <>
      {/* Invisible backdrop to capture clicks */}
      <div className="fixed inset-0 z-[99]" />

      <motion.div
        ref={mergedRef}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.12 }}
        style={{ left: adjustedPos.x, top: adjustedPos.y }}
        className="fixed z-[100] min-w-[180px] max-w-[260px] rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-xl shadow-violet-500/10 py-1 overflow-hidden"
        onContextMenu={(e) => e.preventDefault()}
      >
        {actions.map((action) => (
          <div key={action.key}>
            <button
              onClick={() => {
                if (!action.disabled) action.onClick()
              }}
              disabled={action.disabled}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors text-left',
                action.destructive
                  ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'
                  : action.disabled
                    ? 'text-muted-foreground/40 cursor-not-allowed'
                    : 'text-foreground hover:bg-violet-50 dark:hover:bg-violet-900/20'
              )}
            >
              <action.icon className={cn(
                'w-3.5 h-3.5 flex-shrink-0',
                action.disabled && 'opacity-40'
              )} />
              <span className="flex-1 truncate">{action.label}</span>
            </button>
            {action.dividerAfter && (
              <div className="my-1 border-t border-violet-100 dark:border-violet-800/20" />
            )}
          </div>
        ))}
      </motion.div>
    </>
  )
}

/**
 * Hook to manage annotation context menu state.
 * Returns { contextMenu, handleContextMenu, closeContextMenu }.
 */
export function useAnnotationContextMenu() {
  const [contextMenu, setContextMenu] = useState<{
    annotationId: string
    x: number
    y: number
  } | null>(null)

  const handleContextMenu = useCallback((e: React.MouseEvent, annotationId: string) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({ annotationId, x: e.clientX, y: e.clientY })
  }, [])

  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])

  return { contextMenu, handleContextMenu, closeContextMenu }
}