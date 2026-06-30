'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Pencil,
  Trash2,
  Check,
  X,
  ListPlus,
  Film,
  Link2,
  Play,
  Clock,
  Copy,
  ArrowRight,
  EyeOff,
} from 'lucide-react'
import { TimestampBadge } from './TimestampBadge'
import { AnnotationContextMenu, type ContextMenuAction } from './AnnotationContextMenu'
import ReactMarkdown from 'react-markdown'
import { parseTimeLabel } from './TimeRangeInput'
import { CommentThread } from './CommentThread'
import { AddToPlaylistPopover } from './AddToPlaylistPopover'
import { apiFetch, formatTimestamp } from '@/lib/api'
import { getCategoryDef } from '@/lib/categories'
import { CategoryPicker } from './CategoryPicker'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'

interface AnnotationItemProps {
  id: string
  content: string
  category?: string | null
  timestamp: number
  endTime?: number | null
  commentCount?: number
  videoId?: string
  onTimestampClick?: () => void
  /** Combined save: content + times + category in a single API call */
  onSave?: (id: string, data: { content: string; timestamp: number; endTime: number | null; category?: string | null }) => void
  /** Quick inline time edit from the TimestampBadge (separate from full edit) */
  onTimeChange?: (id: string, start: number, end: number | null) => void
  onDelete?: (id: string) => void
  /** Hide another user's annotation from the current user's space */
  onHide?: (id: string) => void
  /** Whether this annotation belongs to the current user */
  isOwn?: boolean
  onClipCreated?: (clipToken: string) => void
  readOnly?: boolean
  currentTime?: number
  className?: string
  /** Context menu position + annotationId, or null to hide */
  contextMenuState?: { annotationId: string; x: number; y: number } | null
  onContextMenu?: (e: React.MouseEvent, annotationId: string) => void
  onContextMenuClose?: () => void
}

function toLabel(secs: number): string {
  const totalSec = Math.round(secs)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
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

export function AnnotationItem({
  id,
  content,
  category,
  timestamp,
  endTime,
  commentCount,
  videoId,
  onTimestampClick,
  onSave,
  onTimeChange,
  onDelete,
  onClipCreated,
  readOnly = false,
  currentTime,
  className,
  contextMenuState,
  onContextMenu,
  onContextMenuClose,
  isOwn = true,
  onHide,
}: AnnotationItemProps) {
  const { t } = useT()

  // ── Core edit state ──
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(content)
  const [editCategory, setEditCategory] = useState<string | null>(category || null)
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const [timeError, setTimeError] = useState('')
  const [saving, setSaving] = useState(false)

  // ── Focused field tracking for inline editing ──
  type EditField = 'text' | 'category' | 'timestamp'
  const [focusedField, setFocusedField] = useState<EditField | null>(null)

  // ── Other state ──
  const [showPlaylistPopover, setShowPlaylistPopover] = useState(false)
  const [clipCreating, setClipCreating] = useState(false)
  const [clipToken, setClipToken] = useState<string | null>(null)
  const [clipCopied, setClipCopied] = useState(false)
  const [textCopied, setTextCopied] = useState(false)
  const [tagEditing, setTagEditing] = useState(false)

  // ── Refs ──
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const startInputRef = useRef<HTMLInputElement>(null)
  const endInputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Sync local state when props change outside edit mode
  useEffect(() => {
    if (!editing) {
      setEditContent(content)
      setEditCategory(category || null)
      setEditStart('')
      setEditEnd('')
      setTimeError('')
    }
  }, [content, category, timestamp, endTime, editing])

  // Auto-resize textarea to fit content
  useEffect(() => {
    if (editing && textareaRef.current) {
      const el = textareaRef.current
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
  }, [editContent, editing])

  // ── Edit lifecycle ──
  const startEditing = useCallback((focusField: EditField = 'text') => {
    setEditContent(content)
    setEditCategory(category || null)
    setEditStart(toLabel(timestamp))
    setEditEnd(endTime != null && endTime > timestamp ? toLabel(endTime) : '')
    setTagEditing(false)
    setTimeError('')
    setEditing(true)
    setFocusedField(focusField)
  }, [content, category, timestamp, endTime])

  const handleSave = useCallback(() => {
    const trimmed = editContent.trim()
    if (!trimmed) return

    const parsedStart = fromLabel(editStart)
    const newStart = parsedStart ?? Math.round(timestamp)
    const newEndRaw = editEnd.trim()
    const newEnd = newEndRaw ? fromLabel(newEndRaw) : null

    // Validate: if end is set it must be after start
    if (newEnd !== null && newEnd <= newStart) {
      const sL = toLabel(newStart)
      const eL = toLabel(newEnd)
      setTimeError(t('annotationItem.outAfterIn', { out: eL, in: sL }))
      return
    }

    if (parsedStart === null && editStart.trim() !== '') {
      setTimeError(t('annotationItem.invalidInTime'))
      return
    }

    setTimeError('')
    setSaving(true)
    onSave?.(id, { content: trimmed, timestamp: newStart, endTime: newEnd, category: editCategory })
    // Small delay so the UI doesn't flash before the API responds
    setTimeout(() => {
      setSaving(false)
      setEditing(false)
      setFocusedField(null)
    }, 150)
  }, [editContent, editStart, editEnd, editCategory, id, onSave, timestamp, t])

  const handleCancel = useCallback(() => {
    setEditContent(content)
    setEditStart('')
    setEditEnd('')
    setTimeError('')
    setEditing(false)
    setFocusedField(null)
  }, [content])

  // ── Inline field save (for individual field changes that auto-save) ──
  const handleCategorySave = useCallback((newCat: string | null) => {
    setEditCategory(newCat)
    // Auto-save category change immediately
    const parsedStart = fromLabel(editStart) ?? Math.round(timestamp)
    const newEndRaw = editEnd.trim()
    const newEnd = newEndRaw ? fromLabel(newEndRaw) : null
    onSave?.(id, { content: editContent.trim() || content, timestamp: parsedStart, endTime: newEnd, category: newCat })
    setFocusedField(null)
  }, [editStart, editEnd, editContent, content, timestamp, id, onSave])

  const handleTimestampSave = useCallback(() => {
    const parsedStart = fromLabel(editStart)
    if (parsedStart === null && editStart.trim() !== '') {
      setTimeError(t('annotationItem.invalidInTime'))
      return
    }
    const newStart = parsedStart ?? Math.round(timestamp)
    const newEndRaw = editEnd.trim()
    const newEnd = newEndRaw ? fromLabel(newEndRaw) : null

    if (newEnd !== null && newEnd <= newStart) {
      setTimeError(t('annotationItem.outAfterIn', { out: toLabel(newEnd), in: toLabel(newStart) }))
      return
    }

    setTimeError('')
    onSave?.(id, { content: editContent.trim() || content, timestamp: newStart, endTime: newEnd, category: editCategory })
    setFocusedField(null)
  }, [editStart, editEnd, editContent, content, timestamp, editCategory, id, onSave, t])

  // ── Clip / Copy actions ──
  const handleCreateClip = async () => {
    if (!videoId || !endTime || endTime <= timestamp) return
    try {
      setClipCreating(true)
      const clip = await apiFetch('/api/clips', {
        method: 'POST',
        body: JSON.stringify({
          annotationId: id,
          videoId,
          startTime: timestamp,
          endTime,
          title: content.slice(0, 80) || t('annotationItem.clipTitle'),
          content,
        }),
      })
      setClipToken(clip.token)
      onClipCreated?.(clip.token)
    } catch (err) {
      console.error(err)
    } finally {
      setClipCreating(false)
    }
  }

  const handleCopyClipLink = async () => {
    if (!clipToken) return
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/clip/${clipToken}`)
      setClipCopied(true)
      setTimeout(() => setClipCopied(false), 2000)
    } catch {}
  }

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setTextCopied(true)
      setTimeout(() => setTextCopied(false), 1500)
    } catch {}
  }

  const hasSegment = endTime != null && endTime > timestamp

  // ── Context menu ──
  const contextMenuActions: ContextMenuAction[] = []
  if (!editing) {
    if (hasSegment && onTimestampClick) {
      contextMenuActions.push({
        key: 'play',
        label: t('annotationItem.playSegment'),
        icon: Play,
        onClick: () => { onContextMenuClose?.(); onTimestampClick() },
      })
    }
    if (onTimestampClick) {
      contextMenuActions.push({
        key: 'seek',
        label: hasSegment
          ? t('annotationItem.seekTo', { time: formatTimestamp(timestamp) })
          : t('annotationItem.jumpToTimestamp'),
        icon: Clock,
        onClick: () => { onContextMenuClose?.(); onTimestampClick() },
        dividerAfter: true,
      })
    }
    if (hasSegment && videoId) {
      if (clipToken) {
        contextMenuActions.push({
          key: 'copy-clip',
          label: clipCopied ? t('common.copied') : t('common.copyClipLink'),
          icon: clipCopied ? Check : Link2,
          onClick: () => { handleCopyClipLink(); setTimeout(() => onContextMenuClose?.(), 300) },
        })
      } else {
        contextMenuActions.push({
          key: 'create-clip',
          label: clipCreating ? t('common.creating') : t('common.createClip'),
          icon: Film,
          onClick: () => { onContextMenuClose?.(); handleCreateClip() },
          disabled: clipCreating,
        })
      }
      contextMenuActions[contextMenuActions.length - 1].dividerAfter = true
    }
    contextMenuActions.push({
      key: 'copy-text',
      label: textCopied ? t('common.copied') : t('common.copyText'),
      icon: textCopied ? Check : Copy,
      onClick: () => { handleCopyText(); setTimeout(() => onContextMenuClose?.(), 300) },
    })
    if (!readOnly) {
      contextMenuActions.push({
        key: 'add-playlist',
        label: t('common.addToPlaylist'),
        icon: ListPlus,
        onClick: () => { onContextMenuClose?.(); setShowPlaylistPopover(true) },
        dividerAfter: true,
      })
    }
    if (onSave && !readOnly && isOwn) {
      contextMenuActions.push({
        key: 'edit',
        label: t('common.edit'),
        icon: Pencil,
        onClick: () => { onContextMenuClose?.(); startEditing('text') },
      })
    }
    if (isOwn && onDelete && !readOnly) {
      contextMenuActions.push({
        key: 'delete',
        label: t('common.delete'),
        icon: Trash2,
        onClick: () => { onContextMenuClose?.(); onDelete(id) },
        destructive: true,
      })
    }
    if (!isOwn && onHide) {
      contextMenuActions.push({
        key: 'hide',
        label: t('annotationItem.removeFromSpace'),
        icon: EyeOff,
        onClick: () => { onContextMenuClose?.(); onHide(id) },
      })
    }
  }

  const clipButton = (
    <div className="relative">
      <button
        onClick={clipToken ? handleCopyClipLink : handleCreateClip}
        disabled={clipCreating}
        className={cn(
          'p-1.5 rounded-lg transition-colors',
          clipToken
            ? 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'
            : 'text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30'
        )}
        aria-label={clipToken ? t('common.copyClipLink') : t('common.createClip')}
        title={clipToken ? t('common.copyClipLink') : t('common.createClip')}
      >
        {clipCreating ? (
          <div className="w-3.5 h-3.5 border-2 border-violet-300 border-t-violet-600 rounded-full animate-spin" />
        ) : clipToken ? (
          <Link2 className="w-3.5 h-3.5" />
        ) : (
          <Film className="w-3.5 h-3.5" />
        )}
      </button>
      {clipCopied && (
        <div className="absolute right-0 top-full mt-1 px-2 py-1 rounded-md bg-foreground text-background text-[10px] font-medium whitespace-nowrap z-10">
          {t('annotationItem.linkCopied')}
        </div>
      )}
    </div>
  )

  const isContextMenuOpen = contextMenuState?.annotationId === id

  // ── Inline timestamp editor (compact row below text) ──
  const inlineTimestampEditor = (
    <div className="mt-2 pt-2 border-t border-violet-100 dark:border-violet-800/20">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{t('annotationItem.in')}</label>
          <div className="relative">
            <input
              ref={startInputRef}
              type="text"
              value={editStart}
              onChange={(e) => { setEditStart(formatAsYouType(e.target.value)); setTimeError('') }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); endInputRef.current?.focus() }
                if (e.key === 'Escape') { e.preventDefault(); setFocusedField(null) }
              }}
              maxLength={5}
              placeholder="00:00"
              className="w-14 px-1.5 py-1 text-xs font-mono font-semibold text-center rounded-md border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950 text-violet-700 dark:text-violet-300 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent tabular-nums"
            />
            {currentTime != null && (
              <button
                type="button"
                onClick={() => { setEditStart(toLabel(Math.round(currentTime))); setTimeError('') }}
                className="absolute -right-5 top-1/2 -translate-y-1/2 text-violet-400 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
                title={t('annotationItem.setTime')}
              >
                <Clock className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
        </div>

        <ArrowRight className="w-3 h-3 text-violet-300 dark:text-violet-600 flex-shrink-0" />

        <div className="flex items-center gap-1.5">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{t('annotationItem.out')}</label>
          <div className="relative">
            <input
              ref={endInputRef}
              type="text"
              value={editEnd}
              onChange={(e) => { setEditEnd(formatAsYouType(e.target.value)); setTimeError('') }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); handleTimestampSave() }
                if (e.key === 'Escape') { e.preventDefault(); setFocusedField(null) }
              }}
              maxLength={5}
              placeholder="--:--"
              className="w-14 px-1.5 py-1 text-xs font-mono font-semibold text-center rounded-md border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950 text-violet-700 dark:text-violet-300 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent tabular-nums placeholder:text-violet-300 dark:placeholder:text-violet-600"
            />
            {currentTime != null && (
              <button
                type="button"
                onClick={() => { setEditEnd(toLabel(Math.round(currentTime))); setTimeError('') }}
                className="absolute -right-5 top-1/2 -translate-y-1/2 text-violet-400 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
                title={t('annotationItem.setTime')}
              >
                <Clock className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
        </div>

        {/* Live duration */}
        {(() => {
          const s = fromLabel(editStart)
          const e = editEnd.trim() ? fromLabel(editEnd) : null
          if (s !== null && e !== null && e > s) {
            const dur = e - s
            const m = Math.floor(dur / 60)
            const sec = Math.round(dur % 60)
            return (
              <span className="ml-auto text-[10px] font-medium text-violet-500 dark:text-violet-400 tabular-nums">
                {m > 0 ? `${m}m ` : ''}{sec}s
              </span>
            )
          }
          return null
        })()}

        {/* Timestamp save/cancel */}
        <div className="flex items-center gap-1 ml-1">
          <button
            onClick={handleTimestampSave}
            className="p-1 rounded-md text-violet-500 hover:text-violet-700 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors"
            title={t('annotationItem.saveTime')}
          >
            <Check className="w-3 h-3" />
          </button>
          <button
            onClick={() => { setEditStart(toLabel(timestamp)); setEditEnd(endTime != null && endTime > timestamp ? toLabel(endTime) : ''); setTimeError(''); setFocusedField(null) }}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title={t('annotationItem.resetTime')}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Time error */}
      <AnimatePresence>
        {timeError && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="text-[11px] text-red-500 mt-1.5 flex items-center gap-1"
          >
            <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
            </svg>
            {timeError}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      ref={containerRef}
      className={cn(
        'group relative p-4 rounded-xl border transition-all duration-200',
        editing
          ? 'border-violet-300 dark:border-violet-600/60 bg-white dark:bg-slate-950/60 shadow-lg shadow-violet-500/10 ring-2 ring-violet-200/50 dark:ring-violet-700/30'
          : 'border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-violet-950/20 backdrop-blur-sm hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5',
        className
      )}
      onContextMenu={(e) => !editing && onContextMenu?.(e, id)}
    >
      <div className="flex items-start gap-3">
        {/* Left: Timestamp badge */}
        <div className="flex-shrink-0 mt-0.5">
          {editing ? (
            <button
              onClick={() => setFocusedField(focusedField === 'timestamp' ? null : 'timestamp')}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold transition-all',
                focusedField === 'timestamp'
                  ? 'bg-violet-200 text-violet-800 dark:bg-violet-800/60 dark:text-violet-200 ring-1 ring-violet-400 dark:ring-violet-500'
                  : 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300 hover:bg-violet-200 dark:hover:bg-violet-800/50 cursor-pointer'
              )}
              title={t('annotationItem.clickToEditTime')}
            >
              <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
                <circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" strokeWidth={2} />
              </svg>
              <span className="whitespace-nowrap">{editStart || toLabel(timestamp)}</span>
              {(editEnd || (endTime != null && endTime > timestamp)) && (
                <>
                  <span className="text-violet-400 dark:text-violet-500 mx-0.5">&rarr;</span>
                  <span className="whitespace-nowrap">{editEnd || (endTime ? toLabel(endTime) : '--:--')}</span>
                </>
              )}
            </button>
          ) : (
            <TimestampBadge
              seconds={timestamp}
              endTime={endTime}
              onClick={onTimestampClick}
              editable={!readOnly}
              currentTime={currentTime}
              onTimeChange={(start, end) => onTimeChange?.(id, start, end)}
            />
          )}
        </div>

        {/* Center: Content area */}
        <div className="flex-1 min-w-0">
          {editing ? (
            <div className="space-y-2">
              {/* Inline category — clickable tag that opens picker in place */}
              <div>
                <CategoryPicker
                  value={editCategory}
                  onChange={(newCat) => {
                    setEditCategory(newCat)
                    // Auto-save category immediately
                    const parsedStart = fromLabel(editStart) ?? Math.round(timestamp)
                    const newEndRaw = editEnd.trim()
                    const newEnd = newEndRaw ? fromLabel(newEndRaw) : null
                    onSave?.(id, { content: editContent.trim() || content, timestamp: parsedStart, endTime: newEnd, category: newCat })
                  }}
                />
              </div>

              {/* Inline text editor — auto-resizing textarea that looks like the original */}
              <textarea
                ref={textareaRef}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault()
                    handleSave()
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault()
                    handleCancel()
                  }
                }}
                className="w-full px-0 py-0 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap break-words bg-transparent border-none focus:outline-none resize-none placeholder:text-muted-foreground/40"
                placeholder={t('annotationItem.addAnnotationText')}
                rows={1}
                autoFocus
              />

              {/* Inline timestamp editor (toggle-able) */}
              <AnimatePresence>
                {focusedField === 'timestamp' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    {inlineTimestampEditor}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Edit action bar */}
              <div className="flex items-center gap-2 pt-1">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setFocusedField('category')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-md border transition-all',
                      focusedField === 'category'
                        ? 'border-violet-300 dark:border-violet-600 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300'
                        : 'border-transparent text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30'
                    )}
                    title={t('annotationItem.changeCategory')}
                  >
                    <span className="text-[11px]">{editCategory ? getCategoryDef(editCategory).icon : '+'}</span>
                    {t('common.tag')}
                  </button>
                  <button
                    onClick={() => setFocusedField(focusedField === 'timestamp' ? null : 'timestamp')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-md border transition-all',
                      focusedField === 'timestamp'
                        ? 'border-violet-300 dark:border-violet-600 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300'
                        : 'border-transparent text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30'
                    )}
                    title={t('annotationItem.editTimestamp')}
                  >
                    <Clock className="w-2.5 h-2.5" />
                    {t('common.time')}
                  </button>
                </div>

                <div className="flex items-center gap-1 ml-auto">
                  <button
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                  >
                    <X className="w-3 h-3" /> {t('common.discard')}
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={saving || !editContent.trim()}
                    className={cn(
                      'inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-lg transition-all',
                      editContent.trim()
                        ? 'bg-violet-600 text-white hover:bg-violet-700 active:bg-violet-800 shadow-sm shadow-violet-600/25'
                        : 'bg-violet-200 text-violet-400 dark:bg-violet-900/40 dark:text-violet-600 cursor-not-allowed'
                    )}
                  >
                    {saving ? (
                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Check className="w-3 h-3" />
                    )}
                    {t('common.save')}
                  </button>
                </div>
              </div>

              {/* Keyboard hint */}
              <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1.5">
                <kbd className="px-1 py-0.5 rounded bg-muted/80 text-[9px] font-mono">Ctrl+Enter</kbd>
                <span>{t('annotationItem.toSave')}</span>
                <kbd className="ml-1 px-1 py-0.5 rounded bg-muted/80 text-[9px] font-mono">Esc</kbd>
                <span>{t('annotationItem.toCancel')}</span>
              </p>
            </div>
          ) : (
            <>
              {/* ── View mode ── */}
              {/* Inline tag — always visible, directly editable on click */}
              {!readOnly ? (
                tagEditing ? (
                  <div className="mb-1.5">
                    <CategoryPicker
                      value={category || null}
                      onChange={(newCat) => {
                        onSave?.(id, { content, timestamp, endTime: endTime ?? null, category: newCat })
                        setTagEditing(false)
                      }}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTagEditing(true)}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border mb-1.5 transition-all hover:opacity-80',
                      category
                        ? (() => { const c = getCategoryDef(category); return `${c.bgColor} ${c.color} ${c.borderColor}` })()
                        : 'border-dashed border-violet-200 dark:border-violet-700 text-muted-foreground hover:border-violet-400 dark:hover:border-violet-500'
                    )}
                  >
                    {category ? (() => {
                      const c = getCategoryDef(category)
                      return <><span className="text-[11px]">{c.icon}</span>{c.shortLabel}</>
                    })() : (
                      <><span className="text-muted-foreground/60">+</span>{t('common.tag')}</>
                    )}
                  </button>
                )
              ) : (
                category && (
                  <span className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border mb-1.5',
                    (() => { const c = getCategoryDef(category); return `${c.bgColor} ${c.color} ${c.borderColor}` })()
                  )}>
                    <span className="text-[11px]">{getCategoryDef(category).icon}</span>
                    {getCategoryDef(category).shortLabel}
                  </span>
                )
              )}
              <div className="prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-p:my-0 prose-p:text-foreground/90 prose-code:px-1 prose-code:py-0.5 prose-code:rounded-md prose-code:bg-violet-100 dark:prose-code:bg-violet-900/40 prose-code:text-violet-700 dark:prose-code:text-violet-300 prose-code:text-[0.85em] prose-code:font-mono prose-a:text-violet-600 dark:prose-a:text-violet-400 prose-a:underline prose-a:underline-offset-2 prose-strong:text-foreground prose-headings:text-foreground">
                <ReactMarkdown>{content || ''}</ReactMarkdown>
              </div>

              <CommentThread
                annotationId={id}
                commentCount={commentCount}
                readOnly={readOnly}
              />
            </>
          )}
        </div>

        {/* Right: Action buttons */}
        {editing ? (
          <div className="flex-shrink-0 flex flex-col gap-1">
            {/* Close edit mode */}
            <button
              onClick={handleCancel}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              aria-label={t('annotationItem.cancelEditing')}
              title={t('annotationItem.discardChanges')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : !readOnly ? (
          <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-1">
            {hasSegment && clipButton}
            <div className="relative">
              <button
                onClick={() => setShowPlaylistPopover(!showPlaylistPopover)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                aria-label={t('common.addToPlaylist')}
              >
                <ListPlus className="w-3.5 h-3.5" />
              </button>
              {showPlaylistPopover && (
                <AddToPlaylistPopover
                  annotationId={id}
                  onClose={() => setShowPlaylistPopover(false)}
                />
              )}
            </div>
            {onSave && isOwn && (
              <button
                onClick={() => startEditing('text')}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                aria-label={t('annotationItem.editAnnotation')}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {isOwn && onDelete && (
              <button
                onClick={() => onDelete(id)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                aria-label={t('annotationItem.deleteAnnotation')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            {!isOwn && onHide && (
              <button
                onClick={() => onHide(id)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/30 transition-colors"
                aria-label={t('annotationItem.removeFromSpace')}
                title={t('annotationItem.removeFromSpace')}
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : readOnly && hasSegment ? (
          <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            {clipButton}
          </div>
        ) : null}
      </div>

      {/* Context menu */}
      <AnimatePresence>
        {isContextMenuOpen && contextMenuState && (
          <AnnotationContextMenu
            x={contextMenuState.x}
            y={contextMenuState.y}
            onClose={onContextMenuClose ?? (() => {})}
            actions={contextMenuActions}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}