'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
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

function fromLabel(label: string): number {
  const parts = label.trim().split(':')
  if (parts.length === 2) {
    return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0)
  }
  return 0
}

function TimeInput({
  value,
  onChange,
  onBlur,
  onKeyDown,
  inputRef,
  autoFocus,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  onBlur: () => void
  onKeyDown: (e: React.KeyboardEvent) => void
  inputRef: React.RefObject<HTMLInputElement | null>
  autoFocus?: boolean
  placeholder?: string
}) {
  const [caret, setCaret] = useState<{ start: number; end: number } | null>(null)

  const handleSelect = () => {
    if (inputRef.current) {
      setCaret({ start: inputRef.current.selectionStart ?? 0, end: inputRef.current.selectionEnd ?? 0 })
    }
  }

  // Restore caret position after re-render
  useEffect(() => {
    if (caret && inputRef.current) {
      inputRef.current.setSelectionRange(caret.start, caret.end)
    }
  }, [value, caret, inputRef])

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^0-9:]/g, '')
        onChange(raw)
        handleSelect()
      }}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      autoFocus={autoFocus}
      placeholder={placeholder}
      maxLength={5}
      className={cn(
        'w-14 px-1 py-0 text-xs font-mono font-semibold text-center rounded',
        'bg-white dark:bg-slate-900 border border-violet-300 dark:border-violet-600',
        'text-violet-700 dark:text-violet-300',
        'focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent',
        'tabular-nums'
      )}
    />
  )
}

export function TimestampBadge({ seconds, endTime, onClick, editable, onTimeChange, className }: TimestampBadgeProps) {
  const [editing, setEditing] = useState(false)
  const [editStart, setEditStart] = useState(toLabel(seconds))
  const [editEnd, setEditEnd] = useState(toLabel(endTime ?? 0))
  const startRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLInputElement>(null)

  const hasEnd = endTime != null && endTime > seconds

  // Sync local state when props change outside edit mode
  useEffect(() => {
    if (!editing) {
      setEditStart(toLabel(seconds))
      setEditEnd(toLabel(endTime ?? 0))
    }
  }, [seconds, endTime, editing])

  const commitEdit = useCallback(() => {
    const newStart = fromLabel(editStart)
    const newEnd = hasEnd ? fromLabel(editEnd) : null
    if (newStart < 0 || (newEnd !== null && newEnd <= newStart)) {
      // Invalid — revert
      setEditing(false)
      setEditStart(toLabel(seconds))
      setEditEnd(toLabel(endTime ?? 0))
      return
    }
    onTimeChange?.(newStart, newEnd)
    setEditing(false)
  }, [editStart, editEnd, hasEnd, onTimeChange, seconds, endTime])

  const cancelEdit = useCallback(() => {
    setEditStart(toLabel(seconds))
    setEditEnd(toLabel(endTime ?? 0))
    setEditing(false)
  }, [seconds, endTime])

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!editable) return
    setEditing(true)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitEdit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelEdit()
    } else if (e.key === 'Tab' && hasEnd) {
      // Tab from start to end input
      e.preventDefault()
      endRef.current?.focus()
      endRef.current?.select()
    }
  }

  if (editing) {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1 px-2 py-0.5 rounded-md',
          'bg-violet-100 dark:bg-violet-900/40',
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <svg className="w-3 h-3 flex-shrink-0 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
          <circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" strokeWidth={2} />
        </svg>
        <TimeInput
          value={editStart}
          onChange={setEditStart}
          onBlur={commitEdit}
          onKeyDown={handleKeyDown}
          inputRef={startRef}
          autoFocus
        />
        {hasEnd && (
          <>
            <span className="text-violet-400 dark:text-violet-500 text-xs">&rarr;</span>
            <TimeInput
              value={editEnd}
              onChange={setEditEnd}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Tab' && e.shiftKey) {
                  e.preventDefault()
                  startRef.current?.focus()
                  startRef.current?.select()
                } else {
                  handleKeyDown(e)
                }
              }}
              inputRef={endRef}
            />
          </>
        )}
      </div>
    )
  }

  const startLabel = toLabel(seconds)
  let endLabel = ''
  if (hasEnd) {
    endLabel = toLabel(endTime!)
  }

  return (
    <button
      onClick={onClick}
      onDoubleClick={handleDoubleClick}
      title={editable ? 'Double-click to edit time' : undefined}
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
  )
}