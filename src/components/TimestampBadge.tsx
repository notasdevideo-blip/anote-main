'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TimestampBadgeProps {
  seconds: number
  endTime?: number | null
  onClick?: () => void
  editable?: boolean
  onTimeChange?: (start: number, end: number | null) => void
  className?: string
}

function toLabel(secs: number): string {
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

function fromLabel(label: string): number | null {
  const raw = label.trim()
  if (!raw) return null

  const parts = raw.split(':')
  if (parts.length === 2) {
    const m = parseInt(parts[0], 10)
    const s = parseInt(parts[1], 10)
    if (isNaN(m) || isNaN(s) || m < 0 || s < 0 || s > 59) return null
    return m * 60 + s
  }

  if (/^\d{3,4}$/.test(raw)) {
    const s = parseInt(raw.slice(-2), 10)
    const m = parseInt(raw.slice(0, -2), 10)
    if (isNaN(m) || isNaN(s) || s > 59) return null
    return m * 60 + s
  }

  const n = parseInt(raw, 10)
  if (isNaN(n) || n < 0) return null
  return n
}

function formatAsYouType(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.length <= 2) return digits
  return digits.slice(0, -2) + ':' + digits.slice(-2)
}

export function TimestampBadge({ seconds, endTime, onClick, editable, onTimeChange, className }: TimestampBadgeProps) {
  const [editing, setEditing] = useState(false)
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const startRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLInputElement>(null)
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const hasEnd = endTime != null && endTime > seconds

  const enterEdit = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation()
    e?.preventDefault()
    setEditStart(toLabel(seconds))
    setEditEnd(endTime != null && endTime > seconds ? toLabel(endTime) : '')
    setEditing(true)
  }, [seconds, endTime])

  const exitEdit = useCallback(() => {
    setEditing(false)
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current)
      blurTimerRef.current = null
    }
  }, [])

  const commitEdit = useCallback(() => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current)
      blurTimerRef.current = null
    }

    const newStart = fromLabel(editStart)
    if (newStart === null || newStart < 0) {
      exitEdit()
      return
    }

    const endEmpty = editEnd.trim() === ''
    const newEnd = endEmpty ? null : fromLabel(editEnd)

    if (newEnd !== null && newEnd <= newStart) {
      exitEdit()
      return
    }

    onTimeChange?.(newStart, newEnd)
    exitEdit()
  }, [editStart, editEnd, onTimeChange, exitEdit])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current)
    }
  }, [])

  const handleStartKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      endRef.current?.focus()
      endRef.current?.select()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      exitEdit()
    } else if (e.key === 'Tab') {
      e.preventDefault()
      endRef.current?.focus()
      endRef.current?.select()
    }
  }

  const handleEndKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitEdit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      exitEdit()
    } else if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault()
      startRef.current?.focus()
      startRef.current?.select()
    }
  }

  const handleBlur = () => {
    blurTimerRef.current = setTimeout(() => {
      blurTimerRef.current = null
      commitEdit()
    }, 150)
  }

  const handleFocus = () => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current)
      blurTimerRef.current = null
    }
  }

  // ── Edit mode ──
  if (editing) {
    const inputCls = cn(
      'w-[4.5rem] px-1.5 py-0.5 text-xs font-mono font-semibold text-center rounded',
      'bg-white dark:bg-slate-900 border border-violet-300 dark:border-violet-600',
      'text-violet-700 dark:text-violet-300',
      'focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent',
      'tabular-nums'
    )

    return (
      <div
        className={cn(
          'inline-flex items-center gap-1 px-2 py-1 rounded-md',
          'bg-violet-200/80 dark:bg-violet-800/40 ring-1 ring-violet-400 dark:ring-violet-500',
          className
        )}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <svg className="w-3 h-3 flex-shrink-0 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
          <circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" strokeWidth={2} />
        </svg>
        <input
          ref={startRef}
          type="text"
          value={editStart}
          onChange={(e) => setEditStart(formatAsYouType(e.target.value))}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onKeyDown={handleStartKeyDown}
          autoFocus
          maxLength={5}
          placeholder="00:00"
          className={inputCls}
        />
        <span className="text-violet-400 dark:text-violet-500 text-xs select-none">&rarr;</span>
        <input
          ref={endRef}
          type="text"
          value={editEnd}
          onChange={(e) => setEditEnd(formatAsYouType(e.target.value))}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onKeyDown={handleEndKeyDown}
          maxLength={5}
          placeholder="--:--"
          className={inputCls}
        />
      </div>
    )
  }

  // ── Display mode ──
  const startLabel = toLabel(seconds)
  const endLabel = hasEnd ? toLabel(endTime!) : ''

  return (
    <div className="inline-flex items-center gap-0.5 group/badge">
      <button
        onClick={onClick}
        onDoubleClick={editable ? (e) => enterEdit(e) : undefined}
        title={editable ? 'Click to seek · Double-click to edit time' : undefined}
        className={cn(
          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold transition-all duration-200',
          'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
          onClick && 'hover:bg-violet-200 dark:hover:bg-violet-800/50 cursor-pointer active:scale-95',
          editable && 'cursor-text',
          className
        )}
      >
        <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
          <circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" strokeWidth={2} />
        </svg>
        {hasEnd ? (
          <span className="whitespace-nowrap">{startLabel} <span className="text-violet-400 dark:text-violet-500 mx-0.5">&rarr;</span> {endLabel}</span>
        ) : (
          <span>{startLabel}</span>
        )}
      </button>
      {editable && (
        <button
          onClick={(e) => enterEdit(e)}
          className="p-1 rounded-md text-violet-300 dark:text-violet-600 hover:text-violet-600 dark:hover:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/40 opacity-0 group-hover/badge:opacity-100 transition-all duration-150"
          title="Edit time range"
        >
          <Pencil className="w-3 h-3" />
        </button>
      )}
    </div>
  )
}