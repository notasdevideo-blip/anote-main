'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { Pencil, Check, X, Clock, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TimestampBadgeProps {
  seconds: number
  endTime?: number | null
  onClick?: () => void
  editable?: boolean
  onTimeChange?: (start: number, end: number | null) => void
  /** Current video playback time — used for "Set to now" buttons */
  currentTime?: number
  /** Force the popover to be open immediately (used when embedded in the full edit panel) */
  forceEditing?: boolean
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

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60)
  const s = Math.round(secs % 60)
  if (m === 0) return `${s}s`
  if (s === 0) return `${m}m`
  return `${m}m ${s}s`
}

export function TimestampBadge({ seconds, endTime, onClick, editable, onTimeChange, currentTime, forceEditing, className }: TimestampBadgeProps) {
  const [editing, setEditing] = useState(!!forceEditing)
  const [editStart, setEditStart] = useState(() => forceEditing ? toLabel(seconds) : '')
  const [editEnd, setEditEnd] = useState(() => forceEditing && endTime != null && endTime > seconds ? toLabel(endTime) : '')
  const [error, setError] = useState('')
  const [visible, setVisible] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)
  const startInputRef = useRef<HTMLInputElement>(null)
  const endInputRef = useRef<HTMLInputElement>(null)

  const hasEnd = endTime != null && endTime > seconds

  // Animate in/out
  useEffect(() => {
    if (editing) {
      requestAnimationFrame(() => setVisible(true))
    } else {
      setVisible(false)
    }
  }, [editing])

  // Sync with forceEditing prop
  useEffect(() => {
    if (forceEditing && !editing) {
      setEditStart(toLabel(seconds))
      setEditEnd(endTime != null && endTime > seconds ? toLabel(endTime) : '')
      setError('')
      setEditing(true)
    }
  }, [forceEditing])

  // Close on click outside
  const cancelEdit = useCallback(() => {
    setError('')
    if (!forceEditing) {
      setEditing(false)
    }
  }, [forceEditing])

  useEffect(() => {
    if (!editing || forceEditing) return
    const handler = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        cancelEdit()
      }
    }
    const timer = setTimeout(() => document.addEventListener('mousedown', handler), 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handler)
    }
  }, [editing, cancelEdit])

  const openEdit = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation()
    e?.preventDefault()
    setEditStart(toLabel(seconds))
    setEditEnd(endTime != null && endTime > seconds ? toLabel(endTime) : '')
    setError('')
    setEditing(true)
    requestAnimationFrame(() => startInputRef.current?.select())
  }, [seconds, endTime])

  // Live validation message
  const liveError = (() => {
    const s = fromLabel(editStart)
    const eRaw = editEnd.trim()
    const e = eRaw ? fromLabel(eRaw) : null
    if (s === null && editStart.trim() !== '') return 'Invalid start time format'
    if (e === null && eRaw !== '') return 'Invalid end time format'
    if (s !== null && e !== null && e <= s) return `Out (${toLabel(e)}) must be after In (${toLabel(s)})`
    return ''
  })()

  const canSave = (() => {
    const s = fromLabel(editStart)
    if (s === null || s < 0) return false
    const eRaw = editEnd.trim()
    const e = eRaw ? fromLabel(eRaw) : null
    if (e !== null && e <= s) return false
    return true
  })()

  // Sync time values to parent in real-time when in forceEditing mode
  const notifyParent = useCallback((startLbl: string, endLbl: string) => {
    if (!forceEditing || !onTimeChange) return
    const s = fromLabel(startLbl)
    const eRaw = endLbl.trim()
    const e = eRaw ? fromLabel(eRaw) : null
    if (s !== null) {
      onTimeChange(s, e)
    }
  }, [forceEditing, onTimeChange])

  const handleSave = useCallback(() => {
    const newStart = fromLabel(editStart)
    if (newStart === null || newStart < 0) {
      setError('Invalid start time')
      startInputRef.current?.focus()
      return
    }

    const endRaw = editEnd.trim()
    const newEnd = endRaw ? fromLabel(endRaw) : null

    if (newEnd !== null && newEnd <= newStart) {
      setError(`Out (${toLabel(newEnd)}) must be after In (${toLabel(newStart)})`)
      endInputRef.current?.focus()
      return
    }

    setError('')
    onTimeChange?.(newStart, newEnd)
    if (!forceEditing) {
      setEditing(false)
    }
  }, [editStart, editEnd, onTimeChange, forceEditing])

  const setToNow = useCallback((field: 'start' | 'end') => {
    if (currentTime == null) return
    const label = toLabel(Math.round(currentTime))
    if (field === 'start') {
      setEditStart(label)
      setError('')
      startInputRef.current?.select()
      notifyParent(label, editEnd)
    } else {
      setEditEnd(label)
      setError('')
      endInputRef.current?.select()
      notifyParent(editStart, label)
    }
  }, [currentTime, editStart, editEnd, notifyParent])

  const clearEnd = useCallback(() => {
    setEditEnd('')
    setError('')
    endInputRef.current?.focus()
    notifyParent(editStart, '')
  }, [editStart, notifyParent])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (forceEditing) return // let parent handle
      e.preventDefault()
      handleSave()
    } else if (e.key === 'Escape') {
      if (forceEditing) return // let parent handle
      e.preventDefault()
      cancelEdit()
    }
  }

  // Compute live duration
  const parsedStart = fromLabel(editStart)
  const parsedEnd = editEnd.trim() ? fromLabel(editEnd) : null
  const liveDuration = parsedStart !== null && parsedEnd !== null && parsedEnd > parsedStart
    ? parsedEnd - parsedStart
    : null

  // ── Clock icon ──
  const clockIcon = (
    <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
      <circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" strokeWidth={2} />
    </svg>
  )

  // ── Labels ──
  const startLabel = toLabel(seconds)
  const endLabel = hasEnd ? toLabel(endTime!) : null

  // ── Edit popover ──
  if (editing) {
    const inputCls =
      'w-[5rem] px-2 py-1.5 text-xs font-mono font-semibold text-center rounded-lg border ' +
      'border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950 ' +
      'text-violet-700 dark:text-violet-300 placeholder:text-violet-300 dark:placeholder:text-violet-600 ' +
      'focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent tabular-nums'

    const nowBtnCls =
      'inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded-md ' +
      'text-violet-500 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-200 ' +
      'hover:bg-violet-100 dark:hover:bg-violet-800/60 transition-colors'

    const onStartInput = (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = formatAsYouType(e.target.value)
      setError('')
      setEditStart(v)
      notifyParent(v, editEnd)
    }

    const onEndInput = (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = formatAsYouType(e.target.value)
      setError('')
      setEditEnd(v)
      notifyParent(editStart, v)
    }

    // Shared card content (used in both popover and inline modes)
    const editCard = (
      <div
        className={cn(
          'flex flex-col gap-3 p-3.5 rounded-xl border shadow-xl shadow-violet-500/10 min-w-[200px]',
          'bg-white dark:bg-slate-900',
          'border-violet-200/80 dark:border-violet-700/50',
          forceEditing && 'shadow-none min-w-0',
        )}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {/* In */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">In point</label>
            {currentTime != null && (
              <button type="button" onClick={() => setToNow('start')} className={nowBtnCls}>
                <Clock className="w-2.5 h-2.5" /> Now
              </button>
            )}
          </div>
          <input
            ref={startInputRef}
            type="text"
            value={editStart}
            onChange={onStartInput}
            onKeyDown={handleKeyDown}
            autoFocus={!forceEditing}
            maxLength={5}
            placeholder="00:00"
            className={inputCls}
          />
        </div>

        {/* Separator with duration */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-px bg-violet-100 dark:bg-violet-800/50" />
          {liveDuration != null ? (
            <span className="text-[10px] font-medium text-violet-500 dark:text-violet-400 tabular-nums whitespace-nowrap">
              {formatDuration(liveDuration)}
            </span>
          ) : (
            <span className="text-violet-200 dark:text-violet-700/50 text-xs">&rarr;</span>
          )}
          <div className="flex-1 h-px bg-violet-100 dark:bg-violet-800/50" />
        </div>

        {/* Out */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Out point</label>
            <div className="flex items-center gap-1">
              {editEnd.trim() && (
                <button type="button" onClick={clearEnd} className={nowBtnCls} title="Clear end time">
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              )}
              {currentTime != null && (
                <button type="button" onClick={() => setToNow('end')} className={nowBtnCls}>
                  <Clock className="w-2.5 h-2.5" /> Now
                </button>
              )}
            </div>
          </div>
          <input
            ref={endInputRef}
            type="text"
            value={editEnd}
            onChange={onEndInput}
            onKeyDown={handleKeyDown}
            maxLength={5}
            placeholder="--:--"
            className={inputCls}
          />
        </div>

        {/* Error — live + on-save */}
        {(liveError || error) && (
          <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-red-500">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
            </svg>
            {error || liveError}
          </div>
        )}

        {/* Actions — hidden in forceEditing mode (parent has Save/Cancel) */}
        {!forceEditing && (
          <div className="flex items-center justify-end gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={cancelEdit}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg',
                'text-muted-foreground hover:text-foreground hover:bg-muted transition-colors',
              )}
            >
              <X className="w-3 h-3" /> Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSave}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors',
                canSave
                  ? 'bg-violet-600 text-white hover:bg-violet-700 active:bg-violet-800 shadow-sm shadow-violet-600/25'
                  : 'bg-violet-300 text-violet-400 dark:bg-violet-900/40 dark:text-violet-600 cursor-not-allowed',
              )}
            >
              <Check className="w-3 h-3" /> Save
            </button>
          </div>
        )}
      </div>
    )

    // Inline mode for forceEditing (embedded in parent edit panel)
    if (forceEditing) {
      return <div ref={popoverRef}>{editCard}</div>
    }

    // Popover mode (default)
    return (
      <div className="relative inline-flex" ref={popoverRef}>
        {/* Anchor: dimmed badge */}
        <div
          className={cn(
            'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold',
            'bg-violet-100/50 text-violet-400 dark:bg-violet-900/20 dark:text-violet-500',
            className
          )}
        >
          {clockIcon}
          <span className="whitespace-nowrap">{startLabel}</span>
          {hasEnd && (
            <>
              <span className="text-violet-300 dark:text-violet-600 mx-0.5">&rarr;</span>
              <span className="whitespace-nowrap">{endLabel}</span>
            </>
          )}
        </div>

        {/* Floating popover */}
        <div
          className={cn(
            'absolute z-50 top-full left-1/2 -translate-x-1/2 mt-2.5',
            'transition-all duration-150 ease-out origin-top',
            visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none',
          )}
        >
          {editCard}
        </div>
      </div>
    )
  }

  // ── Display mode ──
  const badgeCls = cn(
    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold transition-all duration-200',
    'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
    onClick && 'hover:bg-violet-200 dark:hover:bg-violet-800/50 cursor-pointer active:scale-95',
    className
  )

  const seekWrapper = (children: React.ReactNode) =>
    onClick ? (
      <div onClick={onClick} onDoubleClick={(e) => e.preventDefault()} title="Click to seek" className={badgeCls}>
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
          <span className="whitespace-nowrap">{startLabel}</span>
          {(hasEnd || editable) && (
            <>
              <span className="text-violet-400 dark:text-violet-500 mx-0.5">&rarr;</span>
              {hasEnd ? (
                <span className="whitespace-nowrap">{endLabel}</span>
              ) : editable ? (
                <span className="whitespace-nowrap text-violet-300 dark:text-violet-600 text-[10px]">--:--</span>
              ) : null}
            </>
          )}
        </>
      )}

      {editable && (
        <button
          type="button"
          onClick={openEdit}
          className={cn(
            'p-0.5 rounded transition-all duration-150',
            'text-violet-300 dark:text-violet-600 hover:text-violet-600 dark:hover:text-violet-300',
            'hover:bg-violet-100 dark:hover:bg-violet-900/40',
            'opacity-0 group-hover/badge:opacity-100',
          )}
          title="Edit time range"
        >
          <Pencil className="w-2.5 h-2.5" />
        </button>
      )}
    </div>
  )
}