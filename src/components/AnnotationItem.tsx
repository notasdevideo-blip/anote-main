'use client'

import { useState, useEffect } from 'react'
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
} from 'lucide-react'
import { TimestampBadge } from './TimestampBadge'
import { AnnotationContextMenu, type ContextMenuAction } from './AnnotationContextMenu'
import { parseTimeLabel } from './TimeRangeInput'
import { CommentThread } from './CommentThread'
import { AddToPlaylistPopover } from './AddToPlaylistPopover'
import { apiFetch } from '@/lib/api'
import { getCategoryDef } from '@/lib/categories'
import { CategoryPicker } from './CategoryPicker'
import { cn } from '@/lib/utils'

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
}: AnnotationItemProps) {
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(content)
  const [editCategory, setEditCategory] = useState<string | null>(category || null)
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const [timeError, setTimeError] = useState('')
  const [showPlaylistPopover, setShowPlaylistPopover] = useState(false)
  const [clipCreating, setClipCreating] = useState(false)
  const [clipToken, setClipToken] = useState<string | null>(null)
  const [clipCopied, setClipCopied] = useState(false)
  const [textCopied, setTextCopied] = useState(false)
  const [tagEditing, setTagEditing] = useState(false)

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

  const startEditing = () => {
    setEditContent(content)
    setEditCategory(category || null)
    setEditStart(toLabel(timestamp))
    setEditEnd(endTime != null && endTime > timestamp ? toLabel(endTime) : '')
    setTagEditing(false)
    setEditing(true)
  }

  const handleSave = () => {
    const trimmed = editContent.trim()
    if (!trimmed) return

    const parsedStart = parseTimeLabel(editStart)
    const newStart = parsedStart ?? Math.round(timestamp)
    const newEndRaw = editEnd.trim()
    const newEnd = newEndRaw ? parseTimeLabel(newEndRaw) : null

    // Validate: if end is set it must be after start
    if (newEnd !== null && newEnd <= newStart) {
      const sL = `${String(Math.floor(newStart / 60)).padStart(2, '0')}:${String(newStart % 60).padStart(2, '0')}`
      const eL = `${String(Math.floor(newEnd / 60)).padStart(2, '0')}:${String(newEnd % 60).padStart(2, '0')}`
      setTimeError(`Out (${eL}) must be after In (${sL})`)
      return
    }

    if (parsedStart === null && editStart.trim() !== '') {
      setTimeError('Invalid In time')
      return
    }

    setTimeError('')
    onSave?.(id, { content: trimmed, timestamp: newStart, endTime: newEnd, category: editCategory })
    setEditing(false)
  }

  const handleCancel = () => {
    setEditContent(content)
    setEditStart('')
    setEditEnd('')
    setTimeError('')
    setEditing(false)
  }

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
          title: content.slice(0, 80) || 'Clip',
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

  // Build context menu actions
  const contextMenuActions: ContextMenuAction[] = []
  if (!editing) {
    // Play segment
    if (hasSegment && onTimestampClick) {
      contextMenuActions.push({
        key: 'play',
        label: 'Play segment',
        icon: Play,
        onClick: () => { onContextMenuClose?.(); onTimestampClick() },
      })
    }
    // Seek to time
    if (onTimestampClick) {
      contextMenuActions.push({
        key: 'seek',
        label: hasSegment
          ? `Seek to ${formatTimestamp(timestamp)}`
          : 'Jump to timestamp',
        icon: Clock,
        onClick: () => { onContextMenuClose?.(); onTimestampClick() },
        dividerAfter: true,
      })
    }
    // Create / copy clip
    if (hasSegment && videoId) {
      if (clipToken) {
        contextMenuActions.push({
          key: 'copy-clip',
          label: clipCopied ? 'Copied!' : 'Copy clip link',
          icon: clipCopied ? Check : Link2,
          onClick: () => { handleCopyClipLink(); setTimeout(() => onContextMenuClose?.(), 300) },
        })
      } else {
        contextMenuActions.push({
          key: 'create-clip',
          label: clipCreating ? 'Creating...' : 'Create clip',
          icon: Film,
          onClick: () => { onContextMenuClose?.(); handleCreateClip() },
          disabled: clipCreating,
        })
      }
      contextMenuActions[contextMenuActions.length - 1].dividerAfter = true
    }
    // Copy text
    contextMenuActions.push({
      key: 'copy-text',
      label: textCopied ? 'Copied!' : 'Copy text',
      icon: textCopied ? Check : Copy,
      onClick: () => { handleCopyText(); setTimeout(() => onContextMenuClose?.(), 300) },
    })
    // Add to playlist (only if not readOnly)
    if (!readOnly) {
      contextMenuActions.push({
        key: 'add-playlist',
        label: 'Add to playlist',
        icon: ListPlus,
        onClick: () => { onContextMenuClose?.(); setShowPlaylistPopover(true) },
        dividerAfter: true,
      })
    }
    // Edit
    if (onSave && !readOnly) {
      contextMenuActions.push({
        key: 'edit',
        label: 'Edit',
        icon: Pencil,
        onClick: () => { onContextMenuClose?.(); startEditing() },
      })
    }
    // Delete
    if (onDelete && !readOnly) {
      contextMenuActions.push({
        key: 'delete',
        label: 'Delete',
        icon: Trash2,
        onClick: () => { onContextMenuClose?.(); onDelete(id) },
        destructive: true,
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
        aria-label={clipToken ? 'Copy clip link' : 'Create clip'}
        title={clipToken ? 'Copy clip link' : 'Create independent clip'}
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
          Link copied!
        </div>
      )}
    </div>
  )

  const isContextMenuOpen = contextMenuState?.annotationId === id

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className={cn(
        'group relative p-4 rounded-xl border border-violet-100 dark:border-violet-800/30',
        'bg-white/80 dark:bg-violet-950/20 backdrop-blur-sm',
        'hover:border-violet-300 dark:hover:border-violet-600/50 transition-all duration-200',
        'hover:shadow-lg hover:shadow-violet-500/5',
        className
      )}
      onContextMenu={(e) => onContextMenu?.(e, id)}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          <TimestampBadge
            seconds={timestamp}
            endTime={endTime}
            onClick={onTimestampClick}
            editable={!readOnly && !editing}
            currentTime={currentTime}
            onTimeChange={(start, end) => onTimeChange?.(id, start, end)}
          />
        </div>
        <div className="flex-1 min-w-0">
          {editing ? (
            <div className="space-y-3">
              {/* Category picker in edit mode */}
              <CategoryPicker value={editCategory} onChange={setEditCategory} />
              <textarea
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
                className="w-full px-3 py-2 text-sm rounded-lg border border-violet-200 dark:border-violet-700 bg-white dark:bg-violet-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
                rows={2}
                autoFocus
              />
              <div className="flex gap-1.5">
                <button
                  onClick={handleSave}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors"
                >
                  <Check className="w-3 h-3" /> Save
                </button>
                <button
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                >
                  <X className="w-3 h-3" /> Cancel
                </button>
              </div>
              <TimestampBadge
                seconds={Math.round(timestamp)}
                endTime={endTime ?? null}
                editable={true}
                currentTime={currentTime}
                onTimeChange={(start, end) => {
                  setEditStart(toLabel(start))
                  setEditEnd(end != null ? toLabel(end) : '')
                  setTimeError('')
                }}
                forceEditing
              />
            </div>
          ) : (
            <>
              {/* Inline tag — always visible, directly editable */}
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
                      <><span className="text-muted-foreground/60">+</span>Tag</>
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
              <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap break-words">
                {content}
              </p>

              <CommentThread
                annotationId={id}
                commentCount={commentCount}
                readOnly={readOnly}
              />
            </>
          )}
        </div>
        {!editing && !readOnly && (
          <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-1">
            {/* Create clip button — only for annotations with an end time */}
            {hasSegment && clipButton}
            <div className="relative">
              <button
                onClick={() => setShowPlaylistPopover(!showPlaylistPopover)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                aria-label="Add to playlist"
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
            {onSave && (
              <button
                onClick={startEditing}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                aria-label="Edit annotation"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(id)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                aria-label="Delete annotation"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
        {/* Clip button for readOnly mode */}
        {!editing && readOnly && hasSegment && (
          <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            {clipButton}
          </div>
        )}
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