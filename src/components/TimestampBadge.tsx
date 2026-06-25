'use client'

import { useState, useRef, useCallback } from 'react'
import { Pencil, Check, X, Plus } from 'lucide-react'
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
  const [editingField, setEditingField] = useState<'start' | 'end' | null>(null)
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const startRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLInputElement>(null)

  const hasEnd = endTime != null && endTime > seconds

  // ── Refs for latest values (avoid stale closures in commit) ──
  const editStartRef = useRef(editStart)
  const editEndRef = useRef(editEnd)
  editStartRef.current = editStart
  editEndRef.current = editEnd

  // Snapshot original values when entering edit so commits use the right "other" value
  const originalStartRef = useRef(seconds)
  const originalEndRef = useRef(endTime)

  const enterEditStart = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation()
    e?.preventDefault()
    originalStartRef.current = seconds
    originalEndRef.current = endTime
    setEditStart(toLabel(seconds))
    setEditingField('start')
  }, [seconds, endTime])

  const enterEditEnd = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation()
    e?.preventDefault()
    originalStartRef.current = seconds
    originalEndRef.current = endTime
    setEditEnd(endTime != null && endTime > seconds ? toLabel(endTime) : '')
    setEditingField('end')
  }, [seconds, endTime])

  const commitStartEdit = useCallback(() => {
    const newStart = fromLabel(editStartRef.current)
    if (newStart === null || newStart < 0) {
      setEditingField(null)
      return
    }
    const currentEnd = originalEndRef.current
    if (currentEnd != null && newStart >= currentEnd) {
      setEditingField(null)
      return
    }
    // Save start, then flow into end-time editing
    onTimeChange?.(newStart, currentEnd)
    // Update the ref so commitEndEdit uses the NEW start value
    originalStartRef.current = newStart
    if (editable) {
      // Transition to end-time editing
      setEditEnd(currentEnd != null && currentEnd > newStart ? toLabel(currentEnd) : '')
      setEditingField('end')
    } else {
      setEditingField(null)
    }
  }, [onTimeChange, editable])

  const commitEndEdit = useCallback(() => {
    const endVal = editEndRef.current.trim()
    const newEnd = endVal ? fromLabel(endVal) : null

    if (newEnd !== null && newEnd <= originalStartRef.current) {
      setEditingField(null)
      return
    }
    onTimeChange?.(originalStartRef.current, newEnd)
    setEditingField(null)
  }, [onTimeChange])

  const cancelEdit = useCallback(() => {
    setEditingField(null)
  }, [])

  // ── Key handlers ──
  const handleStartKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitStartEdit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelEdit()
    }
  }

  const handleEndKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitEndEdit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelEdit()
    }
  }

  // ── Blur handlers ──
  const handleStartBlur = () => {
    commitStartEdit()
  }

  const handleEndBlur = () => {
    commitEndEdit()
  }

  // ── Shared styles ──
  const inputCls = cn(
    'w-[4.5rem] px-1.5 py-0.5 text-xs font-mono font-semibold text-center rounded',
    'bg-white dark:bg-slate-900 border border-violet-300 dark:border-violet-600',
    'text-violet-700 dark:text-violet-300',
    'focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent',
    'tabular-nums'
  )

  const smallBtnCls = (variant: 'save' | 'cancel') =>
    cn(
      'p-0.5 rounded transition-colors duration-150',
      variant === 'save'
        ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
        : 'text-muted-foreground hover:bg-muted'
    )

  const pencilBtnCls = cn(
    'p-0.5 rounded transition-all duration-150',
    'text-violet-300 dark:text-violet-600 hover:text-violet-600 dark:hover:text-violet-300',
    'hover:bg-violet-100 dark:hover:bg-violet-900/40',
    'opacity-0 group-hover/badge:opacity-100'
  )

  // ── Clock icon ──
  const clockIcon = (
    <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" strokeWidth={2} />
    </svg>
  )

  // ── Edit input cells (with ✓/✗) ──
  const renderEditingStart = () => (
    <span
      className="inline-flex items-center gap-0.5"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <input
        ref={startRef}
        type="text"
        value={editStart}
        onChange={(e) => setEditStart(formatAsYouType(e.target.value))}
        onBlur={handleStartBlur}
        onKeyDown={handleStartKeyDown}
        autoFocus
        maxLength={5}
        placeholder="00:00"
        className={inputCls}
      />
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); commitStartEdit() }}
        className={smallBtnCls('save')}
        onMouseDown={(e) => e.preventDefault()}
        title="Save start time"
      >
        <Check className="w-3 h-3" />
      </button>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); cancelEdit() }}
        className={smallBtnCls('cancel')}
        onMouseDown={(e) => e.preventDefault()}
        title="Cancel"
      >
        <X className="w-3 h-3" />
      </button>
    </span>
  )

  const renderEditingEnd = () => (
    <span
      className="inline-flex items-center gap-0.5"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <input
        ref={endRef}
        type="text"
        value={editEnd}
        onChange={(e) => setEditEnd(formatAsYouType(e.target.value))}
        onBlur={handleEndBlur}
        onKeyDown={handleEndKeyDown}
        autoFocus
        maxLength={5}
        placeholder="--:--"
        className={inputCls}
      />
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); commitEndEdit() }}
        className={smallBtnCls('save')}
        onMouseDown={(e) => e.preventDefault()}
        title="Save end time"
      >
        <Check className="w-3 h-3" />
      </button>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); cancelEdit() }}
        className={smallBtnCls('cancel')}
        onMouseDown={(e) => e.preventDefault()}
        title="Cancel"
      >
        <X className="w-3 h-3" />
      </button>
    </span>
  )

  // ── Derived labels ──
  const startLabel = toLabel(seconds)
  const endLabel = hasEnd ? toLabel(endTime!) : null

  const isEditing = editingField !== null

  // ── Editing mode ──
  if (isEditing) {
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
        {clockIcon}
        {editingField === 'start' ? (
          <>
            {renderEditingStart()}
            {endLabel && (
              <>
                <span className="text-violet-400 dark:text-violet-500 text-xs select-none">&rarr;</span>
                <span className="text-xs font-mono font-semibold text-violet-400 dark:text-violet-500">{endLabel}</span>
              </>
            )}
          </>
        ) : (
          <>
            <span className="text-xs font-mono font-semibold text-violet-400 dark:text-violet-500">{startLabel}</span>
            <span className="text-violet-400 dark:text-violet-500 text-xs select-none">&rarr;</span>
            {renderEditingEnd()}
          </>
        )}
      </div>
    )
  }

  // ── Display mode ──
  // Use a <div> (not <button>) as the outer container so the inner
  // pencil buttons are never nested inside another <button>.
  const badgeCls = cn(
    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold transition-all duration-200',
    'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
    onClick && 'hover:bg-violet-200 dark:hover:bg-violet-800/50 cursor-pointer active:scale-95',
    className
  )

  // Clickable wrapper for seeking (the whole badge except pencil buttons)
  const seekWrapper = (children: React.ReactNode) =>
    onClick ? (
      <div
        onClick={onClick}
        onDoubleClick={(e) => e.preventDefault()}
        title="Click to seek"
        className={badgeCls}
      >
        {children}
      </div>
    ) : (
      <div className={badgeCls}>{children}</div>
    )

  return (
    <div className="inline-flex items-center gap-0.5 group/badge">
      {seekWrapper(
        <>
          {clockIcon}
          {/* Start time */}
          <span className="inline-flex items-center gap-0.5 group/start">
            <span className="whitespace-nowrap">{startLabel}</span>
          </span>

          {/* Arrow + End time — always visible when editable so user can add end time */}
          {(hasEnd || editable) && (
            <>
              <span className="text-violet-400 dark:text-violet-500 mx-0.5">&rarr;</span>
              {hasEnd ? (
                <span className="inline-flex items-center gap-0.5 group/end">
                  <span className="whitespace-nowrap">{endLabel}</span>
                </span>
              ) : (
                <span className="whitespace-nowrap text-violet-300 dark:text-violet-600 text-[10px]">--:--</span>
              )}
            </>
          )}
        </>
      )}

      {/* Edit buttons sit OUTSIDE the seek wrapper — no nested <button> */}
      {editable && (
        <span className="inline-flex items-center gap-0.5">
          <button
            type="button"
            onClick={enterEditStart}
            className={cn(pencilBtnCls, 'group-hover/start:opacity-100')}
            title="Edit start time"
          >
            <Pencil className="w-2.5 h-2.5" />
          </button>
          {(hasEnd || true) && (
            <button
              type="button"
              onClick={enterEditEnd}
              className={cn(pencilBtnCls, 'group-hover/end:opacity-100')}
              title={hasEnd ? 'Edit end time' : 'Add end time'}
            >
              {hasEnd ? <Pencil className="w-2.5 h-2.5" /> : <Plus className="w-2.5 h-2.5" />}
            </button>
          )}
        </span>
      )}
    </div>
  )
}