'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Film, X, Clock, Loader2 } from 'lucide-react'
import { formatTimestamp } from '@/lib/api'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'
import { parseTimeLabel } from './TimeRangeInput'

interface ClipDialogProps {
  open: boolean
  onClose: () => void
  videoId: string
  /** Pre-fill start time (seconds) */
  defaultStart?: number
  /** Pre-fill end time (seconds) */
  defaultEnd?: number
  /** Pre-fill title */
  defaultTitle?: string
  /** Pre-fill content/description */
  defaultContent?: string
  /** Pre-fill annotation id */
  annotationId?: string
  /** Called after successful clip creation with the clip token */
  onClipCreated?: (clipToken: string) => void
}

function toLabel(secs: number): string {
  const totalSec = Math.round(secs)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

export function ClipDialog({
  open,
  onClose,
  videoId,
  defaultStart,
  defaultEnd,
  defaultTitle,
  defaultContent,
  annotationId,
  onClipCreated,
}: ClipDialogProps) {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [startLabel, setStartLabel] = useState('')
  const [endLabel, setEndLabel] = useState('')
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setTitle(defaultTitle || '')
      setContent(defaultContent || '')
      setStartLabel(defaultStart != null ? toLabel(defaultStart) : '')
      setEndLabel(defaultEnd != null ? toLabel(defaultEnd) : '')
      setError('')
      setCreating(false)
      setTimeout(() => titleRef.current?.focus(), 100)
    }
  }, [open, defaultStart, defaultEnd, defaultTitle, defaultContent])

  const handleCreate = async () => {
    const startTime = parseTimeLabel(startLabel)
    const endTime = parseTimeLabel(endLabel)

    if (!startTime && startLabel.trim() !== '') {
      setError('Invalid start time')
      return
    }
    if (!endTime && endLabel.trim() !== '') {
      setError('Invalid end time')
      return
    }
    if (startTime == null || endTime == null) {
      setError('Both start and end times are required')
      return
    }
    if (endTime <= startTime) {
      setError('End time must be after start time')
      return
    }
    if (!title.trim()) {
      setError('Title is required')
      return
    }

    try {
      setCreating(true)
      const clip = await apiFetch('/api/clips', {
        method: 'POST',
        body: JSON.stringify({
          videoId,
          startTime,
          endTime,
          title: title.trim(),
          content: content.trim(),
          annotationId: annotationId || null,
        }),
      })
      onClipCreated?.(clip.token)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create clip')
    } finally {
      setCreating(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleCreate()
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-2xl shadow-violet-500/10 overflow-hidden"
              onKeyDown={handleKeyDown}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-violet-50 dark:border-violet-800/20">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm shadow-violet-500/25">
                    <Film className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Create Clip</h3>
                    <p className="text-[10px] text-muted-foreground">Share a segment as an independent clip</p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="px-5 py-4 space-y-4">
                {/* Title */}
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Title <span className="text-red-400">*</span>
                  </label>
                  <input
                    ref={titleRef}
                    type="text"
                    value={title}
                    onChange={(e) => { setTitle(e.target.value); setError('') }}
                    placeholder="Give your clip a name..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-violet-100 dark:border-violet-700 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                    maxLength={200}
                  />
                </div>

                {/* Time range */}
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Time Range <span className="text-red-400">*</span>
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <input
                        type="text"
                        value={startLabel}
                        onChange={(e) => { setStartLabel(e.target.value); setError('') }}
                        placeholder="0:00"
                        className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-violet-100 dark:border-violet-700 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1 ml-1">Start</p>
                    </div>
                    <span className="text-muted-foreground text-sm mt-[-12px]">&rarr;</span>
                    <div className="flex-1">
                      <input
                        type="text"
                        value={endLabel}
                        onChange={(e) => { setEndLabel(e.target.value); setError('') }}
                        placeholder="1:00"
                        className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-violet-100 dark:border-violet-700 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1 ml-1">End</p>
                    </div>
                  </div>
                  {/* Duration preview */}
                  {startLabel && endLabel && !error && (() => {
                    const s = parseTimeLabel(startLabel)
                    const e = parseTimeLabel(endLabel)
                    if (s != null && e != null && e > s) {
                      return (
                        <p className="text-[10px] text-violet-600 dark:text-violet-400 mt-1.5 ml-1">
                          Duration: {formatTimestamp(e - s)}
                        </p>
                      )
                    }
                    return null
                  })()}
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Description
                  </label>
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Optional description..."
                    rows={3}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-violet-100 dark:border-violet-700 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none transition-all"
                    maxLength={5000}
                  />
                </div>

                {/* Error */}
                {error && (
                  <p className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-violet-50 dark:border-violet-800/20 bg-violet-50/30 dark:bg-violet-950/10">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={creating || !title.trim() || !startLabel.trim() || !endLabel.trim()}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white shadow-sm transition-all active:scale-[0.98]',
                    'bg-gradient-to-r from-violet-600 to-purple-600 hover:shadow-md shadow-violet-500/25',
                    'disabled:opacity-50 disabled:cursor-not-allowed'
                  )}
                >
                  {creating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Film className="w-3.5 h-3.5" />
                  )}
                  Create Clip
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}