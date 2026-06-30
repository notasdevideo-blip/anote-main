'use client'

import { useMemo, useCallback, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  Play,
  Circle,
  Clock,
  BookOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTimestamp } from '@/lib/api'
import { getCategoryDef } from '@/lib/categories'

export interface Chapter {
  id: string
  title: string
  category?: string | null
  startTime: number
  endTime: number | null
}

interface ChapterPlayerProps {
  chapters: Chapter[]
  currentTime: number
  duration: number
  onSeek: (time: number) => void
  onPlayChapter?: (chapter: Chapter) => void
  className?: string
}

export function ChapterPlayer({
  chapters,
  currentTime,
  duration,
  onSeek,
  onPlayChapter,
  className,
}: ChapterPlayerProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const activeItemRef = useRef<HTMLButtonElement>(null)

  // Sort chapters by startTime
  const sorted = useMemo(
    () => [...chapters].sort((a, b) => a.startTime - b.startTime),
    [chapters]
  )

  // Determine status for each chapter
  const chapterStates = useMemo(() => {
    return sorted.map((ch) => {
      const end = ch.endTime ?? ch.startTime + 5
      const isPast = currentTime > end + 1
      const isCurrent = currentTime >= ch.startTime - 0.3 && currentTime <= end + 0.5
      const isFuture = currentTime < ch.startTime - 0.3
      const progress = isCurrent
        ? Math.max(0, Math.min(1, (currentTime - ch.startTime) / (end - ch.startTime)))
        : isPast
          ? 1
          : 0
      return { ...ch, status: (isPast ? 'done' : isCurrent ? 'active' : 'upcoming') as 'done' | 'active' | 'upcoming', progress, end }
    })
  }, [sorted, currentTime])

  const activeIdx = chapterStates.findIndex((c) => c.status === 'active')
  const completedCount = chapterStates.filter((c) => c.status === 'done').length
  const overallProgress = sorted.length > 0 ? completedCount / sorted.length : 0

  // Auto-scroll active chapter into view
  useEffect(() => {
    if (activeIdx >= 0) {
      activeItemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [activeIdx])

  const handleChapterClick = useCallback((ch: (typeof chapterStates)[number]) => {
    onSeek(ch.startTime)
    onPlayChapter?.(ch)
  }, [onSeek, onPlayChapter])

  if (sorted.length === 0) return null

  return (
    <div
      className={cn(
        'rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden',
        className
      )}
    >
      {/* ─── Header ─── */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-violet-50 dark:border-violet-800/20">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center flex-shrink-0">
          <BookOpen className="w-3.5 h-3.5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-foreground leading-tight">Chapters</h3>
          <p className="text-[11px] text-muted-foreground">
            {completedCount}/{sorted.length} completed
          </p>
        </div>
        {/* Progress ring */}
        <div className="relative w-9 h-9 flex-shrink-0">
          <svg className="w-9 h-9 -rotate-90" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-violet-100 dark:text-violet-900/40" />
            <circle
              cx="18" cy="18" r="15" fill="none"
              stroke="url(#ch-progress-grad)" strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 15}`}
              strokeDashoffset={`${2 * Math.PI * 15 * (1 - overallProgress)}`}
              className="transition-all duration-500"
            />
            <defs>
              <linearGradient id="ch-progress-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-violet-600 dark:text-violet-400">
            {Math.round(overallProgress * 100)}%
          </span>
        </div>
      </div>

      {/* ─── Mini-timeline ─── */}
      <div className="px-4 pt-3 pb-1">
        <div className="relative h-2 rounded-full bg-violet-100 dark:bg-violet-900/30 overflow-hidden">
          {/* Overall progress fill */}
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-violet-400 to-purple-500 rounded-full transition-all duration-300"
            style={{ width: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%' }}
          />
          {/* Chapter markers */}
          {sorted.map((ch, i) => {
            const pct = duration > 0 ? (ch.startTime / duration) * 100 : 0
            const st = chapterStates[i]
            const dotColor = st.status === 'active'
              ? '#a855f7'
              : st.status === 'done'
                ? '#22c55e'
                : getCategoryDef(ch.category || 'note').dotColor
            return (
              <button
                key={ch.id}
                onClick={() => handleChapterClick(st)}
                className={cn(
                  'absolute top-1/2 -translate-y-1/2 rounded-full transition-all duration-200 hover:scale-175 z-10',
                  st.status === 'active'
                    ? 'w-3 h-3 -ml-1.5 ring-2 ring-white dark:ring-slate-900 shadow-md'
                    : st.status === 'done'
                      ? 'w-2.5 h-2.5 -ml-[5px]'
                      : 'w-2 h-2 -ml-1 opacity-50 hover:opacity-100',
                )}
                style={{ left: `${pct}%`, backgroundColor: dotColor }}
                title={`${i + 1}. ${ch.title}`}
              />
            )
          })}
        </div>
        {/* Time labels */}
        <div className="flex justify-between mt-1">
          <span className="text-[10px] font-mono text-muted-foreground">{formatTimestamp(currentTime)}</span>
          <span className="text-[10px] font-mono text-muted-foreground">{formatTimestamp(duration)}</span>
        </div>
      </div>

      {/* ─── Chapter list ─── */}
      <div ref={listRef} className="max-h-64 overflow-y-auto px-2 py-2 space-y-0.5 scrollbar-thin">
        {chapterStates.map((ch, i) => {
          const cat = getCategoryDef(ch.category || 'note')
          const isActive = ch.status === 'active'
          const isDone = ch.status === 'done'
          const chDuration = ch.endTime != null ? ch.endTime - ch.startTime : null

          return (
            <motion.button
              key={ch.id}
              ref={isActive ? activeItemRef : undefined}
              onClick={() => handleChapterClick(ch)}
              initial={false}
              className={cn(
                'w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-200 group',
                isActive
                  ? 'bg-violet-50 dark:bg-violet-950/40 shadow-sm'
                  : isDone
                    ? 'hover:bg-slate-50 dark:hover:bg-slate-900/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-900/30 opacity-80 hover:opacity-100',
              )}
            >
              {/* Status icon */}
              <div className="flex-shrink-0 mt-0.5">
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : isActive ? (
                  <div className="w-4 h-4 rounded-full bg-violet-500 flex items-center justify-center animate-pulse">
                    <Play className="w-2 h-2 text-white ml-[1px]" fill="currentColor" />
                  </div>
                ) : (
                  <Circle className="w-4 h-4 text-muted-foreground/40" />
                )}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-xs font-bold tabular-nums w-5 text-center flex-shrink-0',
                      isActive ? 'text-violet-600 dark:text-violet-400' : isDone ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground/50',
                    )}
                  >
                    {i + 1}
                  </span>
                  <span
                    className={cn(
                      'text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded',
                    )}
                    style={{
                      color: cat.dotColor,
                      background: cat.dotColor + '15',
                    }}
                  >
                    {cat.shortLabel}
                  </span>
                </div>
                <p
                  className={cn(
                    'text-sm leading-snug mt-0.5 line-clamp-2 transition-colors',
                    isActive
                      ? 'text-foreground font-medium'
                      : isDone
                        ? 'text-muted-foreground'
                        : 'text-muted-foreground',
                  )}
                >
                  {ch.title}
                </p>
              </div>

              {/* Time + progress */}
              <div className="flex-shrink-0 text-right mt-0.5">
                <div className="flex items-center gap-1 text-[11px] font-mono text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  {formatTimestamp(ch.startTime)}
                </div>
                {chDuration != null && (
                  <span className="text-[10px] text-muted-foreground/60">
                    {formatTimestamp(chDuration)}
                  </span>
                )}
                {/* Inline progress bar for active chapter */}
                {isActive && chDuration != null && chDuration > 0 && (
                  <div className="mt-1.5 w-12 h-1 rounded-full bg-violet-100 dark:bg-violet-900/40 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-violet-500"
                      initial={false}
                      animate={{ width: `${ch.progress * 100}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                )}
              </div>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}