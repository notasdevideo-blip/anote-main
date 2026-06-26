'use client'

import { Clock, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TimeRangeInputProps {
  startTime: string
  endTime: string
  onStartChange: (v: string) => void
  onEndChange: (v: string) => void
  currentLabel: string
  currentTime?: number
  /** Show validation error externally */
  error?: string
}

function formatAsYouType(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.length <= 2) return digits
  return digits.slice(0, -2) + ':' + digits.slice(-2)
}

function parseTimeValue(label: string): number | null {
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

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60)
  const s = Math.round(secs % 60)
  if (m === 0) return `${s}s`
  if (s === 0) return `${m}m`
  return `${m}m ${s}s`
}

export function TimeRangeInput({
  startTime,
  endTime,
  onStartChange,
  onEndChange,
  currentLabel,
  currentTime,
  error: externalError,
}: TimeRangeInputProps) {
  const inputCls =
    'w-[5rem] px-2 py-1.5 text-xs font-mono font-semibold text-center rounded-lg border ' +
    'border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950 ' +
    'text-violet-700 dark:text-violet-300 placeholder:text-violet-300 dark:placeholder:text-violet-600 ' +
    'focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent tabular-nums'

  const nowBtnCls =
    'inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded-md ' +
    'text-violet-500 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-200 ' +
    'hover:bg-violet-100 dark:hover:bg-violet-800/60 transition-colors'

  // Live validation
  const s = parseTimeValue(startTime)
  const eRaw = endTime.trim()
  const e = eRaw ? parseTimeValue(endTime) : null

  let liveError = ''
  if (s === null && startTime.trim() !== '') liveError = 'Invalid In time'
  if (e === null && eRaw !== '') liveError = 'Invalid Out time'
  if (s !== null && e !== null && e <= s) {
    const fmtS = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`
    const fmtE = `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(Math.round(e % 60)).padStart(2, '0')}`
    liveError = `Out (${fmtE}) must be after In (${fmtS})`
  }

  const displayError = externalError || liveError
  const liveDuration = s !== null && e !== null && e > s ? e - s : null

  const setToNow = (field: 'start' | 'end') => {
    if (currentTime == null) return
    const m = Math.floor(currentTime / 60)
    const sec = Math.round(currentTime % 60)
    const label = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    if (field === 'start') onStartChange(label)
    else onEndChange(label)
  }

  return (
    <div className="flex flex-col gap-2">
      {/* In row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold select-none">In</label>
          <input
            type="text"
            value={startTime}
            onChange={(e) => onStartChange(formatAsYouType(e.target.value))}
            maxLength={5}
            placeholder={currentLabel}
            className={inputCls}
          />
        </div>
        {currentTime != null && (
          <button type="button" onClick={() => setToNow('start')} className={nowBtnCls}>
            <Clock className="w-2.5 h-2.5" /> Now
          </button>
        )}
      </div>

      {/* Out row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold select-none">Out</label>
          <input
            type="text"
            value={endTime}
            onChange={(e) => onEndChange(formatAsYouType(e.target.value))}
            maxLength={5}
            placeholder="--:--"
            className={inputCls}
          />
        </div>
        <div className="flex items-center gap-1">
          {endTime.trim() && (
            <button type="button" onClick={() => onEndChange('')} className={nowBtnCls} title="Clear end time">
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

      {/* Duration or error */}
      <div className="min-h-[16px] flex items-center">
        {displayError ? (
          <div className="flex items-center gap-1 text-[11px] font-medium text-red-500">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
            </svg>
            {displayError}
          </div>
        ) : liveDuration != null ? (
          <span className="text-[11px] text-violet-400 dark:text-violet-500 font-medium tabular-nums">
            Duration: {formatDuration(liveDuration)}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export function parseTimeLabel(label: string): number | null {
  return parseTimeValue(label)
}