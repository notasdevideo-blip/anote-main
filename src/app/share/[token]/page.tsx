'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Send,
  MessageSquare,
  PlusCircle,
  GripVertical,
  Download,
  FileText,
  FileType,
  Code,
  ChevronDown,
  Share2,
  Shield,
  Eye,
  Pencil,
  Users,
  X,
  Square,
  Play,
} from 'lucide-react'
import { useAppStore, type Annotation, type VideoWithCounts } from '@/store/useAppStore'
import { apiFetch, formatTimestamp } from '@/lib/api'
import { exportAnnotations, type ExportFormat } from '@/lib/export'
import { YouTubePlayer } from '@/components/YouTubePlayer'
import { NativeVideoPlayer } from '@/components/NativeVideoPlayer'
import { AnnotationTimeline } from '@/components/AnnotationTimeline'
import { AnnotationItem } from '@/components/AnnotationItem'
import { useAnnotationContextMenu } from '@/components/AnnotationContextMenu'
import { AnnotationUserFilter, type AnnotationUser } from '@/components/AnnotationUserFilter'
import { CategoryPicker } from '@/components/CategoryPicker'
import { cn } from '@/lib/utils'
import { TimeRangeInput, parseTimeLabel } from '@/components/TimeRangeInput'
import { useT } from '@/i18n'

interface ShareData {
  share: {
    id: string
    token: string
    permission: string
    effectivePermission: string
    sharedWithEmail: string
    createdAt: string
  }
  owner: { id: string; name: string; email: string }
  video: {
    id: string
    youtubeUrl: string
    youtubeId: string
    title: string
    thumbnailUrl: string
    filePath: string
    createdAt: string
    annotations: Annotation[]
  }
}

export default function SharedVideoPage() {
  const params = useParams()
  const router = useRouter()
  const token = params.token as string

  const { t } = useT()
  const { userId, setCurrentAnnotations } = useAppStore()

  const [shareData, setShareData] = useState<ShareData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentTime, setCurrentTime] = useState(0)
  const [videoDuration, setVideoDuration] = useState(0)
  const [newAnnotation, setNewAnnotation] = useState('')
  const [newCategory, setNewCategory] = useState<string | null>(null)
  const [newStart, setNewStart] = useState('')
  const [newEnd, setNewEnd] = useState('')
  const [saving, setSaving] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [annotationUserFilter, setAnnotationUserFilter] = useState<string | null>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)
  const { contextMenu, handleContextMenu, closeContextMenu } = useAnnotationContextMenu()

  // Segment playback state
  const [activeSegment, setActiveSegment] = useState<{ startTime: number; endTime: number; annotationId: string } | null>(null)
  const segmentPausedRef = useRef(false)
  const segmentStartingRef = useRef(false)

  // Imperative commands for NativeVideoPlayer
  const [nativeSeekTo, setNativeSeekTo] = useState<number | null>(null)
  const [nativePlayCmd, setNativePlayCmd] = useState(0)
  const [nativePauseCmd, setNativePauseCmd] = useState(0)

  const isNativeVideo = Boolean(shareData?.video.filePath)

  // ─── Player control abstractions (works for both YouTube & native) ───
  const seekTo = useCallback((time: number) => {
    if (isNativeVideo) {
      setNativeSeekTo(time)
      setTimeout(() => setNativeSeekTo(null), 50)
    } else {
      const iframe = document.querySelector('iframe')
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'seekTo', args: [time, true] }),
          '*'
        )
      }
    }
  }, [isNativeVideo])

  const playVideo = useCallback(() => {
    if (isNativeVideo) {
      setNativePlayCmd((n) => n + 1)
    } else {
      const iframe = document.querySelector('iframe')
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
          '*'
        )
      }
    }
  }, [isNativeVideo])

  const pauseVideo = useCallback(() => {
    if (isNativeVideo) {
      setNativePauseCmd((n) => n + 1)
    } else {
      const iframe = document.querySelector('iframe')
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
          '*'
        )
      }
    }
  }, [isNativeVideo])

  // Enforce segment bounds: pause at end, snap back if time skips past, snap to start if seeking before
  // segmentStartingRef prevents false triggers during the initial seek-to-start phase
  useEffect(() => {
    if (!activeSegment) {
      segmentPausedRef.current = false
      return
    }
    // Skip checks while seeking to the start of a new segment
    if (segmentStartingRef.current) return

    const { startTime, endTime } = activeSegment

    // Went past end time — pause and seek back to end
    if (currentTime > endTime + 1.5) {
      pauseVideo()
      seekTo(endTime)
      segmentPausedRef.current = true
      return
    }

    // Reached end time — pause in place
    if (!segmentPausedRef.current && currentTime >= endTime - 0.2 && currentTime <= endTime + 1.5) {
      segmentPausedRef.current = true
      pauseVideo()
      return
    }

    // User seeked before start — snap to start and pause
    if (currentTime < startTime - 0.5) {
      seekTo(startTime)
      segmentPausedRef.current = true
      pauseVideo()
      return
    }
  }, [currentTime, activeSegment, pauseVideo, seekTo])

  const handleSegmentPlay = useCallback((annotation: Annotation) => {
    const startTime = annotation.timestamp
    const endTime = annotation.endTime
    segmentPausedRef.current = false
    segmentStartingRef.current = true
    if (endTime != null && endTime > startTime) {
      setActiveSegment({ startTime, endTime, annotationId: annotation.id })
      seekTo(startTime)
      setTimeout(() => {
        playVideo()
        setTimeout(() => { segmentStartingRef.current = false }, 600)
      }, 300)
    } else {
      setActiveSegment(null)
      seekTo(startTime)
      segmentStartingRef.current = false
    }
  }, [seekTo, playVideo])

  const stopSegment = useCallback(() => {
    setActiveSegment(null)
    segmentPausedRef.current = false
    pauseVideo()
  }, [pauseVideo])

  const annotations = shareData?.video.annotations || []
  const canEdit = shareData?.share.effectivePermission === 'edit'

  const loadShareData = useCallback(async () => {
    try {
      setLoading(true)
      const data = await apiFetch(`/api/shares/${token}`)
      setShareData(data)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('sharePage.failedToLoad')
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    loadShareData()
  }, [loadShareData])

  // Refresh annotations periodically
  useEffect(() => {
    if (!shareData) return
    const interval = setInterval(async () => {
      try {
        const data = await apiFetch(`/api/shares/${token}`)
        setShareData((prev) => {
          if (!prev) return data
          return { ...prev, video: { ...prev.video, annotations: data.video.annotations } }
        })
      } catch {}
    }, 8000)
    return () => clearInterval(interval)
  }, [shareData, token])

  // Click outside export menu
  useEffect(() => {
    if (!exportOpen) return
    const handler = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [exportOpen])

  const handleAddAnnotation = async () => {
    if (!shareData || !userId || !newAnnotation.trim() || !canEdit) return

    const startSec = newStart.trim() ? parseTimeLabel(newStart) : currentTime
    if (startSec === null) return

    const endSec = newEnd.trim() ? parseTimeLabel(newEnd) : null
    if (endSec !== null && endSec <= startSec) return

    try {
      setSaving(true)
      const annotation = await apiFetch(`/api/videos/${shareData.video.id}/annotations`, {
        method: 'POST',
        body: JSON.stringify({ content: newAnnotation.trim(), timestamp: startSec, ...(endSec != null && { endTime: endSec }), ...(newCategory && { category: newCategory }) }),
      })
      setNewCategory(null)
      setShareData((prev) => {
        if (!prev) return prev
        return { ...prev, video: { ...prev.video, annotations: [...prev.video.annotations, annotation] } }
      })
      setNewAnnotation('')
      setNewCategory(null)
      setNewStart('')
      setNewEnd('')
    } catch (err) {
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAnnotation = async (id: string, data: { content: string; timestamp: number; endTime: number | null; category?: string | null }) => {
    if (!canEdit) return
    try {
      const updated = await apiFetch(`/api/annotations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      })
      setShareData((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          video: {
            ...prev.video,
            annotations: prev.video.annotations.map((a) => (a.id === id ? updated : a)),
          },
        }
      })
    } catch (err) {
      console.error(err)
    }
  }

  const handleTimeChange = async (id: string, start: number, end: number | null) => {
    if (!canEdit) return
    try {
      const updated = await apiFetch(`/api/annotations/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ timestamp: start, endTime: end }),
      })
      setShareData((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          video: {
            ...prev.video,
            annotations: prev.video.annotations.map((a) => (a.id === id ? updated : a)),
          },
        }
      })
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteAnnotation = async (id: string) => {
    if (!canEdit) return
    try {
      await apiFetch(`/api/annotations/${id}`, { method: 'DELETE' })
      setShareData((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          video: {
            ...prev.video,
            annotations: prev.video.annotations.filter((a) => a.id !== id),
          },
        }
      })
    } catch (err) {
      console.error(err)
    }
  }

  const handleHideAnnotation = async (id: string) => {
    try {
      await apiFetch(`/api/annotations/${id}/hide`, { method: 'POST' })
      setShareData((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          video: {
            ...prev.video,
            annotations: prev.video.annotations.filter((a) => a.id !== id),
          },
        }
      })
    } catch (err) {
      console.error(err)
    }
  }

  const handleExport = (format: ExportFormat) => {
    if (!shareData) return
    exportAnnotations(shareData.video.title, shareData.video.youtubeId, annotations, format)
    setExportOpen(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleAddAnnotation()
    }
  }

  // ─── Per-user annotation filter ───
  const annotationUsers: AnnotationUser[] = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>()
    for (const a of annotations) {
      const uid = a.userId
      const name = a.user?.name ?? t('common.unknown')
      const existing = map.get(uid)
      if (existing) { existing.count++ } else { map.set(uid, { name, count: 1 }) }
    }
    return Array.from(map.entries())
      .map(([userId, { name, count }]) => ({ userId, name, count }))
      .sort((a, b) => {
        if (a.userId === userId) return -1
        if (b.userId === userId) return 1
        return b.count - a.count
      })
  }, [annotations, userId])

  const filteredAnnotations = useMemo(() => {
    if (!annotationUserFilter) return annotations
    return annotations.filter((a) => a.userId === annotationUserFilter)
  }, [annotations, annotationUserFilter])

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center mb-4 shadow-lg shadow-violet-500/30 animate-pulse">
          <Share2 className="w-7 h-7 text-white" />
        </div>
        <p className="text-sm text-muted-foreground animate-pulse">{t('sharePage.loadingShared')}</p>
      </div>
    )
  }

  // Error state
  if (error || !shareData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10 p-6">
        <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
          <Shield className="w-8 h-8 text-red-500" />
        </div>
        <h2 className="text-lg font-semibold text-foreground mb-2">{t('sharePage.linkNotFound')}</h2>
        <p className="text-sm text-muted-foreground text-center max-w-sm mb-6">
          {error || t('sharePage.linkExpired')}
        </p>
        <button
          onClick={() => router.push('/')}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all"
        >
          {t('sharePage.goToAnnotube')}
        </button>
      </div>
    )
  }

  const video = shareData.video

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10">
      {/* Top bar */}
      <header className="sticky top-0 z-30 h-14 flex items-center gap-3 px-4 md:px-6 border-b border-violet-100/50 dark:border-violet-800/10 bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl">
        <button
          onClick={() => router.push('/')}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          aria-label={t('sharePage.goToAnnotube')}
        >
          <ArrowLeft className="w-4 h-4 text-muted-foreground" />
        </button>
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Share2 className="w-4 h-4 text-violet-500 flex-shrink-0" />
          <h2 className="text-sm font-semibold text-foreground truncate">{t('sharePage.sharedVideo')}</h2>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className={cn(
            'inline-flex items-center gap-1 rounded-lg text-[10px] font-medium px-2 py-1 border',
            canEdit
              ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
              : 'bg-blue-100 text-blue-700 border-blue-300'
          )}>
            {canEdit ? <Pencil className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
            {canEdit ? t('share.canEdit') : t('share.canView')}
          </div>
        </div>
      </header>

      <div className="p-4 md:p-8 max-w-6xl mx-auto">
        <div className="space-y-6">
          {/* Shared by banner */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 p-3 rounded-xl bg-violet-50/50 dark:bg-violet-950/20 border border-violet-100/50 dark:border-violet-800/15"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                {shareData.owner.name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-foreground">
                {t('sharePage.sharedBy', { name: shareData.owner.name })}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {t('sharePage.sharedWith', { permission: shareData.share.effectivePermission })} &middot; {new Date(shareData.share.createdAt).toLocaleDateString()}
              </p>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Video player column */}
            <div className="lg:col-span-3 space-y-4">
              {/* Active segment indicator */}
              {activeSegment && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-t-xl bg-violet-600 text-white text-xs font-medium">
                  <Play className="w-3.5 h-3.5" />
                  <span>{t('sharePage.playingSegment', { range: `${formatTimestamp(activeSegment.startTime)} → ${formatTimestamp(activeSegment.endTime)}` })}</span>
                  <button
                    onClick={stopSegment}
                    className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    <Square className="w-3 h-3" /> {t('common.stop')}
                  </button>
                </div>
              )}

              {isNativeVideo ? (
                <NativeVideoPlayer
                  src={video.filePath}
                  onTimeUpdate={setCurrentTime}
                  onDurationChange={setVideoDuration}
                  seekToTime={nativeSeekTo}
                  playCommand={nativePlayCmd}
                  pauseCommand={nativePauseCmd}
                  annotations={annotations}
                  activeAnnotationId={activeSegment?.annotationId ?? null}
                  className={activeSegment ? 'rounded-t-none' : ''}
                />
              ) : (
                <YouTubePlayer
                  youtubeId={video.youtubeId}
                  onTimeUpdate={setCurrentTime}
                  onDurationChange={setVideoDuration}
                  className={activeSegment ? 'rounded-t-none' : ''}
                />
              )}

              {/* Timeline */}
              <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-4">
                <AnnotationTimeline
                  annotations={filteredAnnotations}
                  currentTime={currentTime}
                  duration={videoDuration}
                  onSeek={(time) => { setActiveSegment(null); segmentPausedRef.current = false; seekTo(time) }}
                />
              </div>

              {/* Video info */}
              <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-foreground leading-snug">{video.title}</h2>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MessageSquare className="w-3.5 h-3.5" />
                        {annotations.length} {annotations.length === 1 ? t('common.annotation') : t('common.annotations')}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Users className="w-3.5 h-3.5" />
                        {new Set(annotations.map((a) => a.userId)).size} {new Set(annotations.map((a) => a.userId)).size === 1 ? t('common.contributor') : t('common.contributors')}
                      </span>
                      <span className="text-xs font-mono text-violet-600 dark:text-violet-400">
                        {formatTimestamp(currentTime)}
                      </span>
                    </div>
                  </div>

                  {/* Export */}
                  <div className="relative flex-shrink-0" ref={exportMenuRef}>
                    <button
                      onClick={() => setExportOpen(!exportOpen)}
                      disabled={annotations.length === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('common.export')}</span>
                      <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${exportOpen ? 'rotate-180' : ''}`} />
                    </button>

                    <AnimatePresence>
                      {exportOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -4, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.95 }}
                          transition={{ duration: 0.15 }}
                          className="absolute right-0 top-full mt-1.5 w-52 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-xl shadow-violet-500/10 overflow-hidden z-50"
                        >
                          <div className="px-3 py-2 border-b border-violet-50 dark:border-violet-800/20">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {t('annotate.exportAs')}
                            </p>
                          </div>
                          {([
                            { format: 'html' as ExportFormat, icon: Code, label: t('annotate.exportHtml'), desc: t('annotate.exportHtmlDesc'), from: 'from-violet-500', to: 'to-purple-500' },
                            { format: 'markdown' as ExportFormat, icon: FileType, label: t('annotate.exportMarkdown'), desc: t('annotate.exportMarkdownDesc'), from: 'from-slate-600', to: 'to-slate-700' },
                            { format: 'text' as ExportFormat, icon: FileText, label: t('annotate.exportPlainText'), desc: t('annotate.exportPlainTextDesc'), from: 'from-amber-500', to: 'to-orange-500' },
                          ]).map((item) => (
                            <button
                              key={item.format}
                              onClick={() => handleExport(item.format)}
                              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-foreground hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors text-left"
                            >
                              <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${item.from} ${item.to} flex items-center justify-center flex-shrink-0`}>
                                <item.icon className="w-4 h-4 text-white" />
                              </div>
                              <div>
                                <p className="text-sm font-medium">{item.label}</p>
                                <p className="text-[10px] text-muted-foreground">{item.desc}</p>
                              </div>
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Add annotation (edit permission only) */}
              {canEdit && (
                <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-4">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <PlusCircle className="w-4 h-4 text-violet-500" />
                    <span className="text-sm font-medium text-foreground">{t('sharePage.addAnnotation')}</span>
                    <div className="ml-auto">
                      <CategoryPicker value={newCategory} onChange={setNewCategory} />
                    </div>
                  </div>
                  <div className="mb-3">
                    <TimeRangeInput
                      startTime={newStart}
                      endTime={newEnd}
                      onStartChange={setNewStart}
                      onEndChange={setNewEnd}
                      currentLabel={formatTimestamp(currentTime)}
                    />
                  </div>
                  <div className="flex gap-2">
                    <textarea
                      value={newAnnotation}
                      onChange={(e) => setNewAnnotation(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={t('sharePage.typeAnnotation')}
                      rows={2}
                      className="flex-1 px-3 py-2.5 text-sm rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none transition-all"
                    />
                    <button
                      onClick={handleAddAnnotation}
                      disabled={saving || !newAnnotation.trim()}
                      className="p-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
                    >
                      {saving ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Annotations column */}
            <div className="lg:col-span-2">
              <div className="sticky top-20">
                <div className="flex items-center gap-2 mb-3">
                  <GripVertical className="w-4 h-4 text-violet-400" />
                  <h3 className="text-sm font-semibold text-foreground">{t('common.annotations')}</h3>
                  <span className="text-xs text-muted-foreground">({filteredAnnotations.length}{filteredAnnotations.length !== annotations.length ? ` / ${annotations.length}` : ''})</span>
                  <div className="ml-auto">
                    <AnnotationUserFilter
                      users={annotationUsers}
                      selectedUserId={annotationUserFilter}
                      onSelect={setAnnotationUserFilter}
                    />
                  </div>
                </div>

                <div className="mb-4"></div>

                <div className="space-y-3 max-h-[calc(100vh-14rem)] overflow-y-auto pr-1 scrollbar-thin">
                  {filteredAnnotations.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center py-12"
                    >
                      <MessageSquare className="w-8 h-8 text-violet-300 mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">
                        {t('sharePage.noAnnotationsYet')}
                      </p>
                    </motion.div>
                  ) : (
                    <AnimatePresence>
                      {filteredAnnotations.map((annotation) => (
                        <div key={annotation.id} className={cn(
                          'relative',
                          activeSegment?.annotationId === annotation.id && 'ring-2 ring-violet-500 rounded-xl'
                        )}>
                          <AnnotationItem
                            id={annotation.id}
                            content={annotation.content}
                            category={annotation.category}
                            timestamp={annotation.timestamp}
                            endTime={annotation.endTime}
                            commentCount={annotation._count?.comments}
                            videoId={video.id}
                            onTimestampClick={() => handleSegmentPlay(annotation)}
                            onSave={canEdit && annotation.userId === userId ? handleSaveAnnotation : undefined}
                            onTimeChange={canEdit && annotation.userId === userId ? handleTimeChange : undefined}
                            onDelete={canEdit && annotation.userId === userId ? handleDeleteAnnotation : undefined}
                            onHide={handleHideAnnotation}
                            isOwn={annotation.userId === userId}
                            readOnly={!canEdit}
                            currentTime={currentTime}
                            contextMenuState={contextMenu}
                            onContextMenu={handleContextMenu}
                            onContextMenuClose={closeContextMenu}
                          />
                          {/* Author badge for shared videos */}
                          {annotation.user && (
                            <div className="absolute top-2 right-2">
                              <span className="text-[9px] text-muted-foreground bg-white/80 dark:bg-slate-950/60 px-1.5 py-0.5 rounded-md">
                                {annotation.user.name}
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </AnimatePresence>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}