'use client'

interface TimeRangeInputProps {
  startTime: string
  endTime: string
  onStartChange: (v: string) => void
  onEndChange: (v: string) => void
  currentLabel: string
}

function formatAsYouType(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.length <= 2) return digits
  return digits.slice(0, -2) + ':' + digits.slice(-2)
}

export function TimeRangeInput({ startTime, endTime, onStartChange, onEndChange, currentLabel }: TimeRangeInputProps) {
  const inputCls =
    'w-[4.5rem] px-1.5 py-1 text-xs font-mono font-semibold text-center rounded-lg border ' +
    'border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950/50 ' +
    'text-violet-700 dark:text-violet-300 placeholder:text-violet-300 dark:placeholder:text-violet-600 ' +
    'focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent tabular-nums'

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-1">
        <label className="text-[10px] text-muted-foreground uppercase tracking-wider select-none">In</label>
        <input
          type="text"
          value={startTime}
          onChange={(e) => onStartChange(formatAsYouType(e.target.value))}
          maxLength={5}
          placeholder={currentLabel}
          className={inputCls}
        />
      </div>
      <span className="text-violet-300 dark:text-violet-600 text-xs select-none">&rarr;</span>
      <div className="flex items-center gap-1">
        <label className="text-[10px] text-muted-foreground uppercase tracking-wider select-none">Out</label>
        <input
          type="text"
          value={endTime}
          onChange={(e) => onEndChange(formatAsYouType(e.target.value))}
          maxLength={5}
          placeholder="--:--"
          className={inputCls}
        />
      </div>
    </div>
  )
}

export function parseTimeLabel(label: string): number | null {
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