'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Link,
  Send,
  ArrowLeft,
  MessageSquare,
  PlusCircle,
  GripVertical,
  Download,
  FileText,
  FileType,
  Code,
  ChevronDown,
  Share2,
  Users,
  Monitor,
  BookOpen,
  Film,
  Upload,
  ListOrdered,
  Sparkles,
  FileDown,
  MessageSquarePlus,
  X,
  Search,
  Play,
  Video,
  BrainCircuit,
} from 'lucide-react'
import { useAppStore, type VideoWithCounts, type Annotation } from '@/store/useAppStore'
import { apiFetch, extractYouTubeId, isDirectVideoUrl, formatTimestamp } from '@/lib/api'
import { exportAnnotations, type ExportFormat } from '@/lib/export'
import { YouTubePlayer } from '@/components/YouTubePlayer'
import { NativeVideoPlayer } from '@/components/NativeVideoPlayer'
import { AnnotationTimeline } from '@/components/AnnotationTimeline'
import { AnnotationItem } from '@/components/AnnotationItem'
import { CategoryPicker } from '@/components/CategoryPicker'
import { useAnnotationContextMenu } from '@/components/AnnotationContextMenu'
import { ShareDialog } from '@/components/ShareDialog'
import { PlaylistBar } from '@/components/PlaylistBar'
import { AnnotationPlaylistBar } from '@/components/AnnotationPlaylistBar'
import { DocumentView } from '@/components/DocumentView'
import { cn } from '@/lib/utils'
import { TimeRangeInput, parseTimeLabel } from '@/components/TimeRangeInput'
import { ClipDialog } from '@/components/ClipDialog'
import { ClipsPanel } from '@/components/ClipsPanel'
import { ChapterPlayer, type Chapter } from '@/components/ChapterPlayer'
import { AnnotationUserFilter, type AnnotationUser } from '@/components/AnnotationUserFilter'
import { ReactionBar } from '@/components/ReactionBar'
import { ANNOTATION_CATEGORIES } from '@/lib/categories'
import { useT } from '@/i18n'
import { AISummaryPanel } from '@/components/AISummaryPanel'
import { VideoAISummaryPanel } from '@/components/VideoAISummaryPanel'

export function AnnotateView() {
  const { t } = useT()
  const {
    userId,
    currentVideo,
    setCurrentVideo,
    setView,
    currentAnnotations,
    setCurrentAnnotations,
    setVideos,
    videos,
    sharedVideoPermission,
    setSharedVideoPermission,
    currentPlaylist,
    setCurrentPlaylist,
    setPlaylistVideoIndex,
    currentAnnotationPlaylist,
    setCurrentAnnotationPlaylist,
    annotationPlaylistIndex,
    setAnnotationPlaylistIndex,
    annotationUserFilter,
    setAnnotationUserFilter,
    videoProgress,
    setVideoProgress,
    annotationSearch,
    setAnnotationSearch,
    annotationCategoryFilter,
    setAnnotationCategoryFilter,
    aiSummary,
    setAiSummary,
    aiSummaryLoading,
    setAiSummaryLoading,
    aiSettings,
    videoSummary,
    setVideoSummary,
    videoSummaryLoading,
    setVideoSummaryLoading,
    showAiPanel,
    setShowAiPanel,
    showVideoAiPanel,
    setShowVideoAiPanel,
  } = useAppStore()

  const isNativeVideo = Boolean(currentVideo?.filePath)
  const isReadOnly = sharedVideoPermission === 'view'

  // ─── Per-user annotation space ───
  const annotationUsers: AnnotationUser[] = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>()
    for (const a of currentAnnotations) {
      const uid = a.userId
      const name = a.user?.name ?? 'Unknown'
      const existing = map.get(uid)
      if (existing) { existing.count++ } else { map.set(uid, { name, count: 1 }) }
    }
    // Put current user first
    return Array.from(map.entries())
      .map(([userId, { name, count }]) => ({ userId, name, count }))
      .sort((a, b) => {
        if (a.userId === userId) return -1
        if (b.userId === userId) return 1
        return b.count - a.count
      })
  }, [currentAnnotations, userId])

  const filteredAnnotations = useMemo(() => {
    let result = currentAnnotations
    if (annotationUserFilter) {
      result = result.filter((a) => a.userId === annotationUserFilter)
    }
    if (annotationSearch) {
      const q = annotationSearch.toLowerCase()
      result = result.filter((a) => a.content.toLowerCase().includes(q))
    }
    if (annotationCategoryFilter) {
      result = result.filter((a) => a.category === annotationCategoryFilter)
    }
    return result
  }, [currentAnnotations, annotationUserFilter, annotationSearch, annotationCategoryFilter])

  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [newAnnotation, setNewAnnotation] = useState('')
  const [newCategory, setNewCategory] = useState<string | null>(null)
  const [documentMode, setDocumentMode] = useState(false)
  const [saving, setSaving] = useState(false)
  const [videoLoading, setVideoLoading] = useState(false)
  const [videoDuration, setVideoDuration] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [clipDialogOpen, setClipDialogOpen] = useState(false)
  const [clipsPanelOpen, setClipsPanelOpen] = useState(false)
  const [chapterViewOpen, setChapterViewOpen] = useState(false)
  const { contextMenu, handleContextMenu, closeContextMenu } = useAnnotationContextMenu()
  const [currentTime, setCurrentTime] = useState(0)
  const [activeSegment, setActiveSegment] = useState<{ startTime: number; endTime: number; annotationId: string } | null>(null)
  const segmentPausedRef = useRef(false)
  const segmentStartingRef = useRef(false)
  const [newStart, setNewStart] = useState('')
  const [newEnd, setNewEnd] = useState('')
  const [showAiSummary, setShowAiSummary] = useState(false)
  const [savedProgress, setSavedProgress] = useState<{ position: number; duration: number; _dismissed?: boolean } | null>(null)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)
  const splitContainerRef = useRef<HTMLDivElement>(null)

  // ─── Live annotation sync: which annotation is the video currently at? ───
  const liveAnnotationId = useMemo(() => {
    if (filteredAnnotations.length === 0) return null
    // Find the annotation whose time range contains currentTime
    const match = filteredAnnotations.find((a) => {
      const end = a.endTime ?? a.timestamp + 5
      return currentTime >= a.timestamp - 0.3 && currentTime <= end + 0.5
    })
    // If no range match, find the nearest past annotation (latest one before currentTime)
    if (!match) {
      const past = filteredAnnotations
        .filter((a) => a.timestamp <= currentTime + 0.3)
        .sort((a, b) => b.timestamp - a.timestamp)
      return past[0]?.id ?? null
    }
    return match.id
  }, [filteredAnnotations, currentTime])

  // Auto-scroll annotation list to the live annotation (debounced)
  const liveScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevLiveIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (liveAnnotationId === prevLiveIdRef.current) return
    prevLiveIdRef.current = liveAnnotationId
    if (!liveAnnotationId) return
    // Don't auto-scroll if user is actively playing a segment (they control navigation)
    if (activeSegment) return
    if (liveScrollTimerRef.current) clearTimeout(liveScrollTimerRef.current)
    liveScrollTimerRef.current = setTimeout(() => {
      const el = listRef.current?.querySelector(`[data-annotation-id="${liveAnnotationId}"]`)
      if (el) {
        const container = listRef.current
        if (!container) return
        const rect = el.getBoundingClientRect()
        const containerRect = container.getBoundingClientRect()
        // Only scroll if the element is outside the visible area
        if (rect.top < containerRect.top || rect.bottom > containerRect.bottom - 40) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }
    }, 400) // debounce to avoid constant scrolling
    return () => { if (liveScrollTimerRef.current) clearTimeout(liveScrollTimerRef.current) }
  }, [liveAnnotationId, activeSegment])

  // Imperative commands for NativeVideoPlayer
  const [nativeSeekTo, setNativeSeekTo] = useState<number | null>(null)
  const [nativePlayCmd, setNativePlayCmd] = useState(0)
  const [nativePauseCmd, setNativePauseCmd] = useState(0)

  // ─── Time-synced annotation: which annotation covers the current time ───
  const timeSyncedAnnotationId = useMemo(() => {
    if (!playing) return null
    for (let i = filteredAnnotations.length - 1; i >= 0; i--) {
      const a = filteredAnnotations[i]
      if (currentTime >= a.timestamp - 0.3) {
        const end = a.endTime ?? a.timestamp + 5
        if (currentTime <= end + 0.5) return a.id
      }
    }
    return null
  }, [filteredAnnotations, currentTime, playing])

  // Auto-scroll to the time-synced annotation
  const prevSyncedRef = useRef<string | null>(null)
  useEffect(() => {
    if (timeSyncedAnnotationId && timeSyncedAnnotationId !== prevSyncedRef.current) {
      prevSyncedRef.current = timeSyncedAnnotationId
      const el = listRef.current?.querySelector(`[data-annotation-id="${timeSyncedAnnotationId}"]`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }
  }, [timeSyncedAnnotationId])

  // ─── Resizable split panel ───
  const MIN_VIDEO_PCT = 30
  const MIN_ANN_PCT = 25
  const [splitPct, setSplitPct] = useState(() => {
    if (typeof window === 'undefined') return 60
    const saved = localStorage.getItem('annotube_split_pct')
    return saved ? Number(saved) : 60
  })
  const [isDraggingSplit, setIsDraggingSplit] = useState(false)

  const handleSplitMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsDraggingSplit(true)
  }, [])

  useEffect(() => {
    if (!isDraggingSplit) return
    const handleMove = (e: MouseEvent) => {
      const container = splitContainerRef.current
      if (!container) return
      const rect = container.getBoundingClientRect()
      const pct = ((e.clientX - rect.left) / rect.width) * 100
      const clamped = Math.min(100 - MIN_ANN_PCT, Math.max(MIN_VIDEO_PCT, pct))
      setSplitPct(clamped)
    }
    const handleUp = () => {
      setIsDraggingSplit(false)
      localStorage.setItem('annotube_split_pct', String(splitPct))
    }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isDraggingSplit, splitPct])

  const loadVideoAnnotations = useCallback(async (videoId: string) => {
    if (!userId) return
    try {
      setVideoLoading(true)
      const [videoData, annotationsData] = await Promise.all([
        apiFetch(`/api/videos/${videoId}`),
        apiFetch(`/api/videos/${videoId}/annotations`),
      ])
      setCurrentVideo(videoData)
      setCurrentAnnotations(annotationsData)
    } catch (err) {
      console.error(err)
    } finally {
      setVideoLoading(false)
    }
  }, [userId, setCurrentVideo, setCurrentAnnotations])

  useEffect(() => {
    if (currentVideo && userId) {
      loadVideoAnnotations(currentVideo.id)
      // Reset search/filter when switching videos
      setAnnotationSearch('')
      setAnnotationCategoryFilter(null)
      setShowAiSummary(false)
      setSavedProgress(null)
      // Check for saved progress
      const cached = videoProgress[currentVideo.id]
      if (cached && cached.position > 10) {
        setSavedProgress(cached)
      } else {
        apiFetch(`/api/videos/${currentVideo.id}/progress`).then((data) => {
          if (data?.position > 10) {
            setSavedProgress({ position: data.position, duration: data.duration })
            setVideoProgress(currentVideo.id, data.position, data.duration)
          }
        }).catch(() => {})
      }
    }
  }, [currentVideo?.id])

  const handleSubmitUrl = async () => {
    const trimmed = url.trim()
    const ytId = extractYouTubeId(trimmed)
    const isVideo = !ytId && isDirectVideoUrl(trimmed)
    if (!ytId && !isVideo) return

    try {
      setLoading(true)
      const body = ytId
        ? { youtubeUrl: trimmed }
        : { videoUrl: trimmed }

      const video = await apiFetch('/api/videos', {
        method: 'POST',
        body: JSON.stringify(body),
      })

      setCurrentVideo(video)
      setCurrentAnnotations([])

      if (!videos.find((v) => v.id === video.id)) {
        setVideos([video, ...videos])
      }

      try {
        const annotations = await apiFetch(`/api/videos/${video.id}/annotations`)
        setCurrentAnnotations(annotations)
      } catch {}
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleUploadVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !userId) return

    try {
      setUploading(true)
      setUploadProgress(0)

      const formData = new FormData()
      formData.append('video', file)

      // Simulate progress (fetch doesn't support upload progress natively)
      const progressInterval = setInterval(() => {
        setUploadProgress((p) => Math.min(p + Math.random() * 15, 90))
      }, 300)

      const video = await apiFetch('/api/videos/upload', {
        method: 'POST',
        body: formData,
      })

      clearInterval(progressInterval)
      setUploadProgress(100)

      setCurrentVideo(video)
      setCurrentAnnotations([])

      if (!videos.find((v) => v.id === video.id)) {
        setVideos([video, ...videos])
      }

      try {
        const annotations = await apiFetch(`/api/videos/${video.id}/annotations`)
        setCurrentAnnotations(annotations)
      } catch {}

      setUrl('')
    } catch (err) {
      console.error(err)
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const handleAddAnnotation = async () => {
    if (!currentVideo || !userId || !newAnnotation.trim()) return

    const startSec = newStart.trim() ? parseTimeLabel(newStart) : currentTime
    if (startSec === null) return

    const endSec = newEnd.trim() ? parseTimeLabel(newEnd) : null
    if (endSec !== null && endSec <= startSec) return

    try {
      setSaving(true)
      const annotation = await apiFetch(`/api/videos/${currentVideo.id}/annotations`, {
        method: 'POST',
        body: JSON.stringify({ content: newAnnotation.trim(), timestamp: startSec, ...(endSec != null && { endTime: endSec }), ...(newCategory && { category: newCategory }) }),
      })

      setCurrentAnnotations([...currentAnnotations, annotation])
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
    try {
      const updated = await apiFetch(`/api/annotations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      })
      setCurrentAnnotations(currentAnnotations.map((a) => (a.id === id ? updated : a)))
    } catch (err) {
      console.error(err)
    }
  }

  const handleTimeChange = async (id: string, start: number, end: number | null) => {
    try {
      const updated = await apiFetch(`/api/annotations/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ timestamp: start, endTime: end }),
      })
      setCurrentAnnotations(currentAnnotations.map((a) => (a.id === id ? updated : a)))
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteAnnotation = async (id: string) => {
    try {
      await apiFetch(`/api/annotations/${id}`, { method: 'DELETE' })
      setCurrentAnnotations(currentAnnotations.filter((a) => a.id !== id))
    } catch (err) {
      console.error(err)
    }
  }

  const handleHideAnnotation = async (id: string) => {
    try {
      await apiFetch(`/api/annotations/${id}/hide`, { method: 'POST' })
      setCurrentAnnotations(currentAnnotations.filter((a) => a.id !== id))
    } catch (err) {
      console.error(err)
    }
  }

  // When navigating away from annotate view, clear shared permission
  useEffect(() => {
    return () => setSharedVideoPermission(null)
  }, [])

  // ─── Player control abstractions (works for both YouTube & native) ───
  const postToPlayer = useCallback((func: string, args: unknown[] = []) => {
    if (isNativeVideo) return // native player uses state-based commands
    const iframe = document.querySelector('iframe')
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      )
    }
  }, [isNativeVideo])

  const seekTo = useCallback((time: number) => {
    if (isNativeVideo) {
      setNativeSeekTo(time)
      // Reset so the same time can be triggered again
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

  // Helper to advance annotation playlist after segment ends
  const maybeAdvancePlaylist = useCallback(() => {
    const apItems = currentAnnotationPlaylist?.items
    if (apItems && annotationPlaylistIndex < apItems.length - 1) {
      const nextIdx = annotationPlaylistIndex + 1
      const goNext = (window as unknown as Record<string, (i: number) => Promise<void>>).__apGoToIndex
      if (goNext) {
        setTimeout(() => goNext(nextIdx), 600)
      }
    }
  }, [currentAnnotationPlaylist, annotationPlaylistIndex])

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
      maybeAdvancePlaylist()
      return
    }

    // Reached end time — pause in place
    if (!segmentPausedRef.current && currentTime >= endTime - 0.2 && currentTime <= endTime + 1.5) {
      segmentPausedRef.current = true
      pauseVideo()
      maybeAdvancePlaylist()
      return
    }

    // User seeked before start — snap to start and pause
    if (currentTime < startTime - 0.5) {
      seekTo(startTime)
      segmentPausedRef.current = true
      pauseVideo()
      return
    }
  }, [currentTime, activeSegment, pauseVideo, seekTo, maybeAdvancePlaylist])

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
        // Allow segment enforcement after seek+play settle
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

  // Auto-play annotation when annotation playlist index changes
  const prevApIndexRef = useRef(annotationPlaylistIndex)
  useEffect(() => {
    if (prevApIndexRef.current === annotationPlaylistIndex) return
    prevApIndexRef.current = annotationPlaylistIndex

    const items = currentAnnotationPlaylist?.items
    if (!items || !currentVideo) return
    const item = items[annotationPlaylistIndex]
    if (!item) return

    // Only auto-play if the annotation belongs to the current video
    if (item.annotation.videoId !== currentVideo.id) return

    const annotation = item.annotation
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
      }, 500)
    } else {
      setActiveSegment(null)
      seekTo(startTime)
      segmentStartingRef.current = false
    }
  }, [annotationPlaylistIndex, currentAnnotationPlaylist, currentVideo, seekTo, playVideo])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleAddAnnotation()
    }
  }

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

  // ─── Video progress saving (debounced) ───
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!currentVideo || !videoDuration || currentTime < 1) return
    // Update local state immediately
    setVideoProgress(currentVideo.id, currentTime, videoDuration)
    // Debounce API call
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current)
    progressTimerRef.current = setTimeout(() => {
      apiFetch(`/api/videos/${currentVideo.id}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ position: currentTime, duration: videoDuration }),
      }).catch(() => {})
    }, 3000)
    return () => { if (progressTimerRef.current) clearTimeout(progressTimerRef.current) }
  }, [currentTime, currentVideo?.id, videoDuration, setVideoProgress])

  // ─── AI Summary handler ───
  const handleAiSummary = useCallback(async () => {
    if (!currentVideo) return
    if (aiSummary[currentVideo.id]) {
      setShowAiSummary((prev) => !prev)
      return
    }
    try {
      setAiSummaryLoading(currentVideo.id)
      const data = await apiFetch(`/api/videos/${currentVideo.id}/summarize`, {
        method: 'POST',
        body: JSON.stringify({ aiSettings }),
      })
      if (data.error) throw new Error(data.error)
      setAiSummary(currentVideo.id, data.summary || data)
      setShowAiSummary(true)
    } catch (err) {
      console.error('AI summary error:', err)
    } finally {
      setAiSummaryLoading(null)
    }
  }, [currentVideo, aiSummary, aiSettings, setAiSummary, setAiSummaryLoading])

  // ─── Video Summary handler (transcript-based AI summary) ───
  const [showVideoSummary, setShowVideoSummary] = useState(false)

  const handleVideoSummary = useCallback(async () => {
    if (!currentVideo) return
    if (videoSummary[currentVideo.id]) {
      setShowVideoSummary((prev) => !prev)
      return
    }
    try {
      setVideoSummaryLoading(currentVideo.id)
      const data = await apiFetch(`/api/videos/${currentVideo.id}/video-summarize`, {
        method: 'POST',
        body: JSON.stringify({ aiSettings }),
      })
      if (data.error) throw new Error(data.error)
      setVideoSummary(currentVideo.id, data.summary)
      setShowVideoSummary(true)
    } catch (err) {
      console.error('Video summary error:', err)
    } finally {
      setVideoSummaryLoading(null)
    }
  }, [currentVideo, videoSummary, aiSettings, setVideoSummary, setVideoSummaryLoading])

  const handleExport = (format: ExportFormat) => {
    if (!currentVideo) return
    exportAnnotations(currentVideo.title, currentVideo.youtubeId, currentAnnotations, format)
    setExportOpen(false)
  }

  // URL input state
  if (!currentVideo) {
    return (
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => setView('dashboard')}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> {t('common.backToDashboard')}
        </button>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-violet-100 to-purple-100 dark:from-violet-900/30 dark:to-purple-900/30 flex items-center justify-center mb-4">
            <Link className="w-10 h-10 text-violet-500" />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            {t('annotate.startAnnotating')}
          </h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
            {t('annotate.startDesc')}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-6 space-y-4"
        >
          {/* URL input */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">{t('annotate.videoUrl')}</label>
            <div className="flex gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmitUrl()}
                placeholder={t('annotate.urlPlaceholder')}
                className="flex-1 px-4 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
              />
              <button
                onClick={handleSubmitUrl}
                disabled={loading || !url.trim()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  t('annotate.load')
                )}
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {t('annotate.urlHelp')}
            </p>
          </div>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-violet-100 dark:border-violet-800/30" /></div>
            <div className="relative flex justify-center"><span className="px-3 bg-white/80 dark:bg-slate-950/40 text-xs text-muted-foreground">{t('common.or')}</span></div>
          </div>

          {/* Upload */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">{t('annotate.uploadVideo')}</label>
            <label
              className={cn(
                'flex flex-col items-center justify-center gap-2 px-4 py-6 rounded-xl border-2 border-dashed cursor-pointer transition-all',
                uploading
                  ? 'border-violet-300 bg-violet-50/50 dark:bg-violet-950/20'
                  : 'border-violet-200 dark:border-violet-800/40 hover:border-violet-400 dark:hover:border-violet-600 hover:bg-violet-50/50 dark:hover:bg-violet-950/20'
              )}
            >
              {uploading ? (
                <>
                  <div className="w-8 h-8 border-2 border-violet-300 border-t-violet-600 rounded-full animate-spin" />
                  <span className="text-sm text-violet-600 dark:text-violet-400 font-medium">{t('annotate.uploading', { percent: Math.round(uploadProgress) })}</span>
                  <div className="w-48 h-1.5 rounded-full bg-violet-100 dark:bg-violet-900/30 overflow-hidden">
                    <div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-violet-400" />
                  <span className="text-sm text-muted-foreground">
                    <span className="font-medium text-violet-600 dark:text-violet-400">{t('annotate.clickToUpload')}</span> {t('annotate.dragAndDrop')}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{t('annotate.uploadHint')}</span>
                </>
              )}
              <input
                type="file"
                accept="video/*"
                onChange={handleUploadVideo}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>
        </motion.div>
      </div>
    )
  }

  // Annotation view
  return (
    <div className="space-y-6">
      {/* Playlist bar */}
      {currentPlaylist && (
        <div className="mb-4">
          <PlaylistBar />
        </div>
      )}

      {/* Annotation playlist bar */}
      <AnnotationPlaylistBar />

      {/* Back button */}
      <button
        onClick={() => {
          if (currentAnnotationPlaylist) {
            setCurrentAnnotationPlaylist(null)
            setAnnotationPlaylistIndex(0)
          } else if (currentPlaylist) {
            setCurrentPlaylist(null)
            setPlaylistVideoIndex(0)
          } else {
            setCurrentVideo(null)
            setView('dashboard')
          }
        }}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> {currentAnnotationPlaylist ? t('common.exitAnnotationPlaylist') : currentPlaylist ? t('common.exitPlaylist') : t('common.backToDashboard')}
      </button>

      {/* Video title & action bar — always visible */}
      <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground leading-snug">{currentVideo.title}</h2>
            <div className="flex items-center gap-3 mt-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <MessageSquare className="w-3.5 h-3.5" />
                {currentAnnotations.length} {currentAnnotations.length === 1 ? t('common.annotation') : t('common.annotations')}
              </span>
              {!documentMode && (
                <span className="text-xs font-mono text-violet-600 dark:text-violet-400">
                  {formatTimestamp(currentTime)}
                </span>
              )}
            </div>
          </div>

          {/* AI Summary button (annotations) */}
          {!documentMode && (
          <button
            onClick={handleAiSummary}
            disabled={currentAnnotations.length === 0}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[44px]',
              showAiSummary
                ? 'bg-violet-600 text-white border-violet-600 shadow-sm shadow-violet-500/20'
                : 'border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 disabled:opacity-40 disabled:cursor-not-allowed'
            )}
            title={t('annotate.aiSummary')}
          >
            {aiSummaryLoading === currentVideo.id ? (
              <div className="w-3.5 h-3.5 border-2 border-violet-300 border-t-violet-600 rounded-full animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{aiSummaryLoading === currentVideo.id ? t('ai.generating') : t('annotate.aiSummary')}</span>
          </button>
          )}

          {/* AI Summary Panel toggle (built-in InvokeLLM) */}
          {!documentMode && (
          <button
            onClick={() => setShowAiPanel(!showAiPanel)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[44px]',
              showAiPanel
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-500/20'
                : 'border-emerald-100 dark:border-emerald-800/30 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
            )}
            title={t('ai.panelTitle')}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('ai.panelTitle')}</span>
          </button>
          )}

          {/* Video AI Summary Panel toggle (enhanced InvokeLLM) */}
          {!documentMode && (
          <button
            onClick={() => setShowVideoAiPanel(!showVideoAiPanel)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[44px]',
              showVideoAiPanel
                ? 'bg-amber-600 text-white border-amber-600 shadow-sm shadow-amber-500/20'
                : 'border-amber-100 dark:border-amber-800/30 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/40'
            )}
            title={t('videoAi.panelTitle')}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('videoAi.panelTitle')}</span>
          </button>
          )}

          {/* Video Summary button (transcript-based, YouTube only) */}
          {!documentMode && currentVideo?.youtubeId && (
          <button
            onClick={handleVideoSummary}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[44px]',
              showVideoSummary
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20'
                : 'border-indigo-100 dark:border-indigo-800/30 text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/40'
            )}
            title={t('ai.videoSummary')}
          >
            {videoSummaryLoading === currentVideo.id ? (
              <div className="w-3.5 h-3.5 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
            ) : (
              <Video className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{videoSummaryLoading === currentVideo.id ? t('ai.generating') : t('ai.videoSummary')}</span>
          </button>
          )}

          {/* Document view toggle */}
          <button
            onClick={() => setDocumentMode(!documentMode)}
            disabled={currentAnnotations.length === 0}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors',
              documentMode
                ? 'bg-violet-600 text-white border-violet-600 shadow-sm shadow-violet-500/20'
                : 'border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 disabled:opacity-40 disabled:cursor-not-allowed'
            )}
            title={documentMode ? t('common.backToAnnotateView') : t('annotate.readAsDocument')}
          >
            {documentMode ? <Monitor className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{documentMode ? t('annotate.annotate') : t('annotate.document')}</span>
          </button>

          {/* Chapter player toggle */}
          {!documentMode && (
          <button
            onClick={() => setChapterViewOpen(!chapterViewOpen)}
            disabled={currentAnnotations.length === 0}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors',
              chapterViewOpen
                ? 'bg-violet-600 text-white border-violet-600 shadow-sm shadow-violet-500/20'
                : 'border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 disabled:opacity-40 disabled:cursor-not-allowed'
            )}
            title={t('annotate.chapterNavigation')}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('annotate.chapters')}</span>
          </button>
          )}

          {/* Share button (only for own videos, hide in document mode) */}
          {!sharedVideoPermission && !documentMode && (
          <button
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('annotate.share')}</span>
          </button>
          )}

          {/* Export dropdown (hide in document mode) */}
          {!documentMode && (
          <div className="relative flex-shrink-0" ref={exportMenuRef}>
            <button
              onClick={() => setExportOpen(!exportOpen)}
              disabled={currentAnnotations.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label={t('layout.exportAnnotations')}
              aria-expanded={exportOpen}
              aria-haspopup="true"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('annotate.export')}</span>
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
                  role="menu"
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
                      role="menuitem"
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
                  {/* PDF Export */}
                  <button
                    onClick={() => { window.open(`/api/videos/${currentVideo.id}/export-pdf`, '_blank'); setExportOpen(false) }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-foreground hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors text-left"
                    role="menuitem"
                  >
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-pink-500 flex items-center justify-center flex-shrink-0">
                      <FileDown className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{t('pdf.exportAnnotations')}</p>
                      <p className="text-[10px] text-muted-foreground">PDF</p>
                    </div>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          )}
          {/* Clips buttons (hide in document mode) */}
          {!documentMode && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setClipDialogOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors"
              title={t('annotate.createClipTooltip')}
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('common.clip')}</span>
            </button>
            <button
              onClick={() => setClipsPanelOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors"
              title={t('annotate.viewMyClips')}
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('annotate.myClips')}</span>
            </button>
          </div>
          )}
        </div>
      </div>

      {/* Share dialog */}
      <ShareDialog
        videoId={currentVideo.id}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
      />

      {/* Clip creation dialog */}
      <ClipDialog
        open={clipDialogOpen}
        onClose={() => setClipDialogOpen(false)}
        videoId={currentVideo.id}
        defaultStart={currentTime}
        defaultEnd={undefined}
        defaultTitle=""
        defaultContent=""
        onClipCreated={() => {
          setClipDialogOpen(false)
          setClipsPanelOpen(true)
        }}
      />

      {/* Clips panel */}
      <ClipsPanel
        open={clipsPanelOpen}
        onClose={() => setClipsPanelOpen(false)}
        videoId={currentVideo.id}
        onCreateNew={() => setClipDialogOpen(true)}
      />

      {/* Document mode: full-screen reading view */}
      {documentMode ? (
        <DocumentView
          videoTitle={currentVideo.title}
          videoCreatedAt={currentVideo.createdAt}
          annotations={currentAnnotations}
          onBack={() => setDocumentMode(false)}
        />
      ) : (
      <>
      {/* ─── Resizable split layout (desktop) / stacked (mobile) ─── */}
      <div
        ref={splitContainerRef}
        className="flex flex-col lg:flex-row gap-4 lg:gap-0"
      >
        {/* Video player column */}
        <div
          className="space-y-4 shrink-0 w-full select-none lg:select-auto"
          style={{ flexBasis: `${splitPct}%` }}
        >
          {/* Resume progress banner */}
          {savedProgress && !savedProgress._dismissed && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-violet-100 dark:bg-violet-900/40 border border-violet-200 dark:border-violet-700/50"
            >
              <div className="w-6 h-6 rounded-lg bg-violet-200 dark:bg-violet-800/60 flex items-center justify-center flex-shrink-0">
                <Play className="w-3 h-3 text-violet-700 dark:text-violet-300" />
              </div>
              <button
                onClick={() => { seekTo(savedProgress.position); setSavedProgress(null) }}
                className="flex-1 text-left min-h-[44px] flex items-center"
              >
                <p className="text-xs font-medium text-violet-700 dark:text-violet-300">
                  {t('progress.continueWatching')}
                </p>
                <p className="text-[10px] text-violet-500 dark:text-violet-400">
                  {t('annotate.resumeFrom', { time: formatTimestamp(savedProgress.position) })}
                </p>
              </button>
              <button
                onClick={() => setSavedProgress((prev) => prev ? { ...prev, _dismissed: true as const } : null)}
                className="p-1.5 rounded-lg hover:bg-violet-200 dark:hover:bg-violet-800/60 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label={t('common.close')}
              >
                <X className="w-3.5 h-3.5 text-violet-500" />
              </button>
            </motion.div>
          )}

          {isNativeVideo ? (
            <NativeVideoPlayer
              src={currentVideo.filePath}
              onTimeUpdate={setCurrentTime}
              onDurationChange={setVideoDuration}
              seekToTime={nativeSeekTo}
              playCommand={nativePlayCmd}
              pauseCommand={nativePauseCmd}
              annotations={filteredAnnotations}
              activeAnnotationId={activeSegment?.annotationId ?? null}
              onAnnotationClick={(a) => {
                const el = listRef.current?.querySelector(`[data-annotation-id="${a.id}"]`)
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }}
            />
          ) : (
            <YouTubePlayer
              youtubeId={currentVideo.youtubeId}
              onTimeUpdate={setCurrentTime}
              onDurationChange={setVideoDuration}
            />
          )}

          {/* Inline interactive timeline — tight under the player */}
          {filteredAnnotations.length > 0 && (
            <div className="px-1">
              <AnnotationTimeline
                annotations={filteredAnnotations}
                currentTime={currentTime}
                duration={videoDuration}
                onSeek={(time) => { setActiveSegment(null); segmentPausedRef.current = false; seekTo(time) }}
              />
            </div>
          )}

          {/* Chapter player (compact) */}
          {chapterViewOpen && filteredAnnotations.length > 0 && (
            <ChapterPlayer
              chapters={filteredAnnotations.map((a) => ({
                id: a.id,
                title: a.content,
                category: a.category ?? null,
                startTime: a.timestamp,
                endTime: a.endTime ?? null,
              } as Chapter))}
              currentTime={currentTime}
              duration={videoDuration}
              onSeek={(time) => { setActiveSegment(null); segmentPausedRef.current = false; seekTo(time) }}
              onPlayChapter={(ch) => {
                if (ch.endTime != null && ch.endTime > ch.startTime) {
                  segmentPausedRef.current = false
                  segmentStartingRef.current = true
                  setActiveSegment({ startTime: ch.startTime, endTime: ch.endTime, annotationId: ch.id })
                  seekTo(ch.startTime)
                  setTimeout(() => {
                    playVideo()
                    setTimeout(() => { segmentStartingRef.current = false }, 600)
                  }, 300)
                }
              }}
            />
          )}

          {/* Shared video permission banner */}
          {sharedVideoPermission && (
            <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-violet-50/50 dark:bg-violet-950/20 backdrop-blur-sm p-3 flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                <Users className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
              </div>
              <p className="text-xs text-violet-700 dark:text-violet-300">
                {t('annotate.sharedVideoPermission', { permission: t(sharedVideoPermission === 'edit' ? 'annotate.editPermission' : 'annotate.viewPermission') })}
              </p>
            </div>
          )}

          {/* AI Summary Panel (InvokeLLM — built-in) */}
          <AISummaryPanel videoId={currentVideo.id} />

          {/* Video AI Summary Panel (enhanced, built-in InvokeLLM) */}
          <VideoAISummaryPanel videoId={currentVideo.id} />

        </div>

        {/* ─── Drag handle (desktop only) ─── */}
        <div
          className={cn(
            'hidden lg:flex flex-col items-center justify-center w-3 -mx-1.5 relative z-10 shrink-0 cursor-col-resize rounded-lg transition-colors duration-150',
            isDraggingSplit
              ? 'bg-violet-200/60 dark:bg-violet-700/30'
              : 'hover:bg-violet-100 dark:hover:bg-violet-900/30'
          )}
          onMouseDown={handleSplitMouseDown}
          role="separator"
          aria-orientation="vertical"
          aria-valuenow={Math.round(splitPct)}
          tabIndex={0}
        >
          <div className={cn(
            'w-[3px] rounded-full transition-all duration-150',
            isDraggingSplit
              ? 'h-12 bg-violet-400'
              : 'h-6 bg-violet-200 dark:bg-violet-700'
          )} />
        </div>

        {/* Annotations column — desktop only */}
        <div
          className="hidden lg:block w-full min-w-0 lg:pl-4 select-none lg:select-auto"
          style={{ flexBasis: `${100 - splitPct}%` }}
        >
          <div className="lg:sticky lg:top-20 lg:h-[calc(100vh-14rem)] flex flex-col">
            {/* Column header */}
            <div className="flex items-center justify-between mb-3 flex-shrink-0">
              <div className="flex items-center gap-2">
                <GripVertical className="w-4 h-4 text-violet-400" />
                <h3 className="text-sm font-semibold text-foreground">{t('annotate.annotations')}</h3>
                <span className="text-xs text-muted-foreground">({filteredAnnotations.length}{filteredAnnotations.length !== currentAnnotations.length ? ` / ${currentAnnotations.length}` : ''})</span>
              </div>
              <div className="flex items-center gap-2">
                <AnnotationUserFilter
                  users={annotationUsers}
                  selectedUserId={annotationUserFilter}
                  onSelect={setAnnotationUserFilter}
                />
              {/* Live indicator */}
              {timeSyncedAnnotationId && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/30">
                  <div className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />
                  <span className="text-[10px] font-medium text-violet-600 dark:text-violet-400">{t('annotate.live')}</span>
                </div>
              )}
              </div>
            </div>

            {/* Search & Category filter bar */}
            <div className="flex-shrink-0 mb-3 space-y-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={annotationSearch}
                  onChange={(e) => setAnnotationSearch(e.target.value)}
                  placeholder={t('annotate.annotationSearch')}
                  className="w-full pl-8 pr-8 py-2 text-xs rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all min-h-[44px]"
                />
                {annotationSearch && (
                  <button
                    onClick={() => setAnnotationSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                    aria-label={t('annotationSearch.clearSearch')}
                  >
                    <X className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                )}
              </div>
              <div className="relative">
                <select
                  value={annotationCategoryFilter || ''}
                  onChange={(e) => setAnnotationCategoryFilter(e.target.value || null)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all min-h-[44px] appearance-none pr-8"
                  aria-label={t('annotationSearch.filterByCategory')}
                >
                  <option value="">{t('annotationSearch.allCategories')}</option>
                  {ANNOTATION_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>{cat.label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              </div>
              {(annotationSearch || annotationCategoryFilter) && currentAnnotations.length > 0 && (
                <p className="text-[10px] text-muted-foreground px-1">
                  {filteredAnnotations.length === 0
                    ? t('annotationSearch.noMatches')
                    : `${filteredAnnotations.length} ${filteredAnnotations.length === 1 ? t('common.result') : t('common.results')}`
                  }
                </p>
              )}
            </div>

            {/* AI Summary card */}
            <AnimatePresence>
              {showAiSummary && aiSummary[currentVideo.id] && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex-shrink-0 mb-3 overflow-hidden"
                >
                  <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/30 dark:to-purple-950/30 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                        <span className="text-xs font-semibold text-violet-700 dark:text-violet-300">{t('ai.summaryOf', { title: currentVideo.title })}</span>
                      </div>
                      <button
                        onClick={() => setShowAiSummary(false)}
                        className="p-1 rounded-md hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                        aria-label={t('common.close')}
                      >
                        <X className="w-3.5 h-3.5 text-violet-400" />
                      </button>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">{aiSummary[currentVideo.id]}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Video Summary card (transcript-based) */}
            <AnimatePresence>
              {showVideoSummary && videoSummary[currentVideo.id] && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex-shrink-0 mb-3 overflow-hidden"
                >
                  <div className="rounded-xl border border-indigo-100 dark:border-indigo-800/30 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-950/30 dark:to-blue-950/30 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-indigo-500" />
                        <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">{t('ai.videoSummaryOf', { title: currentVideo.title })}</span>
                      </div>
                      <button
                        onClick={() => setShowVideoSummary(false)}
                        className="p-1 rounded-md hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                        aria-label={t('common.close')}
                      >
                        <X className="w-3.5 h-3.5 text-indigo-400" />
                      </button>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">{videoSummary[currentVideo.id]}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Scrollable list */}
            <div ref={listRef} className="flex-1 min-h-0 space-y-2 overflow-y-auto pr-1 scrollbar-thin">

            {/* Active segment banner */}
            {activeSegment && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-100 dark:bg-violet-900/40 border border-violet-200 dark:border-violet-700/50"
              >
                <div className="w-2 h-2 rounded-full bg-violet-500 animate-pulse" />
                <span className="text-xs font-medium text-violet-700 dark:text-violet-300">
                  {t('annotate.playingSegment', { range: `${formatTimestamp(activeSegment.startTime)} - ${formatTimestamp(activeSegment.endTime)}` })}
                </span>
                <button
                  onClick={stopSegment}
                  className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md bg-violet-200 dark:bg-violet-800/60 text-violet-700 dark:text-violet-300 hover:bg-violet-300 dark:hover:bg-violet-700 transition-colors"
                >
                  {t('common.stop')}
                </button>
              </motion.div>
            )}
              {videoLoading ? (
                <>
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="animate-pulse rounded-xl border border-violet-100 dark:border-violet-800/20 p-4">
                      <div className="h-4 bg-muted rounded-lg w-16 mb-2" />
                      <div className="h-3 bg-muted rounded-lg w-full" />
                      <div className="h-3 bg-muted rounded-lg w-2/3 mt-1" />
                    </div>
                  ))}
                </>
              ) : filteredAnnotations.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-12"
                >
                  <MessageSquare className="w-8 h-8 text-violet-300 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    {annotationUserFilter ? t('annotate.noAnnotationsUser') : t('annotate.noAnnotationsYet')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {annotationUserFilter ? t('annotate.tryDifferentUser') : t('annotate.playAndAddNote')}
                  </p>
                </motion.div>
              ) : (
                <AnimatePresence>
                  {filteredAnnotations.map((annotation) => {
                    const isTimeSynced = annotation.id === timeSyncedAnnotationId
                    const isSegmentActive = activeSegment?.annotationId === annotation.id
                    return (
                      <motion.div
                        key={annotation.id}
                        data-annotation-id={annotation.id}
                        layout
                        className={cn(
                          'rounded-xl transition-all duration-300',
                          isTimeSynced && !isSegmentActive && 'ring-2 ring-violet-400/60 bg-violet-50/50 dark:bg-violet-950/20',
                        )}
                      >
                        <AnnotationItem
                          id={annotation.id}
                          content={annotation.content}
                          category={annotation.category}
                          timestamp={annotation.timestamp}
                          endTime={annotation.endTime}
                          commentCount={annotation._count?.comments}
                          videoId={currentVideo.id}
                          onTimestampClick={() => handleSegmentPlay(annotation)}
                          className={isSegmentActive ? 'ring-2 ring-violet-500 rounded-xl' : undefined}
                          onSave={isReadOnly ? undefined : handleSaveAnnotation}
                          onTimeChange={isReadOnly ? undefined : handleTimeChange}
                          onDelete={isReadOnly ? undefined : handleDeleteAnnotation}
                          onHide={isReadOnly ? undefined : handleHideAnnotation}
                          isOwn={annotation.userId === userId}
                          readOnly={isReadOnly}
                          currentTime={currentTime}
                          contextMenuState={contextMenu}
                          onContextMenu={handleContextMenu}
                          onContextMenuClose={closeContextMenu}
                        />
                        {/* Reaction bar */}
                        <div className="px-3 pb-2 pt-1">
                          <ReactionBar
                            annotationId={annotation.id}
                            reactions={annotation.reactions || []}
                            currentUserId={userId}
                          />
                        </div>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              )}
            </div>

            {/* ─── Add annotation form (sticky bottom) ─── */}
            {!isReadOnly && currentVideo && (
              <div className="flex-shrink-0 mt-3 pt-3 border-t border-violet-100 dark:border-violet-800/20">
                <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-violet-500" />
                    <span className="text-xs font-medium text-foreground">{t('annotate.newAnnotation')}</span>
                    <span className="text-[10px] font-mono text-muted-foreground ml-auto">{formatTimestamp(currentTime)}</span>
                    <div>
                      <CategoryPicker value={newCategory} onChange={setNewCategory} />
                    </div>
                  </div>
                  <TimeRangeInput
                    startTime={newStart}
                    endTime={newEnd}
                    onStartChange={setNewStart}
                    onEndChange={setNewEnd}
                    currentLabel={formatTimestamp(currentTime)}
                  />
                  <div className="flex gap-2">
                    <textarea
                      ref={inputRef}
                      value={newAnnotation}
                      onChange={(e) => setNewAnnotation(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={t('annotate.typeAnnotation')}
                      rows={2}
                      className="flex-1 px-3 py-2 text-sm rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none transition-all"
                    />
                    <button
                      onClick={handleAddAnnotation}
                      disabled={saving || !newAnnotation.trim()}
                      className="p-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 self-end"
                      aria-label={t('annotate.addAnnotation')}
                    >
                      {saving ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─── Mobile: FAB to toggle annotation sidebar ─── */}
      <button
        onClick={() => setMobileSidebarOpen(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-violet-600 to-purple-600 text-white shadow-xl shadow-violet-500/30 hover:shadow-violet-500/50 active:scale-95 transition-all flex items-center justify-center"
        aria-label={t('common.newAnnotation')}
      >
        <MessageSquarePlus className="w-6 h-6" />
      </button>

      {/* ─── Mobile: Bottom sheet annotation sidebar ─── */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
            />
            {/* Bottom sheet */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="lg:hidden fixed inset-x-0 bottom-0 z-50 h-[70vh] rounded-t-2xl bg-background border-t border-violet-100 dark:border-violet-800/30 shadow-2xl flex flex-col select-none"
            >
              {/* Drag handle */}
              <div className="flex-shrink-0 flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-muted-foreground/20" />
              </div>
              {/* Close button */}
              <div className="flex-shrink-0 flex items-center justify-between px-4 pb-2">
                <div className="flex items-center gap-2">
                  <GripVertical className="w-4 h-4 text-violet-400" />
                  <h3 className="text-sm font-semibold text-foreground">{t('annotate.annotations')}</h3>
                  <span className="text-xs text-muted-foreground">({filteredAnnotations.length})</span>
                </div>
                <button
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-2 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                  aria-label={t('common.close')}
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>

              {/* Mobile search & filter */}
              <div className="flex-shrink-0 px-4 mb-2 space-y-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  <input
                    type="text"
                    value={annotationSearch}
                    onChange={(e) => setAnnotationSearch(e.target.value)}
                    placeholder={t('annotate.annotationSearch')}
                    className="w-full pl-8 pr-8 py-2.5 text-xs rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all min-h-[44px]"
                  />
                  {annotationSearch && (
                    <button
                      onClick={() => setAnnotationSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>
                  )}
                </div>
                <div className="flex gap-2 items-center">
                  <AnnotationUserFilter
                    users={annotationUsers}
                    selectedUserId={annotationUserFilter}
                    onSelect={setAnnotationUserFilter}
                  />
                  <div className="relative flex-1">
                    <select
                      value={annotationCategoryFilter || ''}
                      onChange={(e) => setAnnotationCategoryFilter(e.target.value || null)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all min-h-[44px] appearance-none pr-8"
                    >
                      <option value="">{t('annotationSearch.allCategories')}</option>
                      {ANNOTATION_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>{cat.label}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
                {(annotationSearch || annotationCategoryFilter) && currentAnnotations.length > 0 && (
                  <p className="text-[10px] text-muted-foreground">
                    {filteredAnnotations.length === 0
                      ? t('annotationSearch.noMatches')
                      : `${filteredAnnotations.length} ${filteredAnnotations.length === 1 ? t('common.result') : t('common.results')}`
                    }
                  </p>
                )}
              </div>

              {/* Mobile AI summary */}
              <AnimatePresence>
                {showAiSummary && aiSummary[currentVideo.id] && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex-shrink-0 mx-4 mb-2 overflow-hidden"
                  >
                    <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/30 dark:to-purple-950/30 p-3">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                          <span className="text-xs font-semibold text-violet-700 dark:text-violet-300">{t('ai.summary')}</span>
                        </div>
                        <button
                          onClick={() => setShowAiSummary(false)}
                          className="p-1 rounded-md hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                        >
                          <X className="w-3.5 h-3.5 text-violet-400" />
                        </button>
                      </div>
                      <p className="text-xs text-foreground leading-relaxed line-clamp-4">{aiSummary[currentVideo.id]}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Mobile annotation list */}
              <div ref={listRef} className="flex-1 min-h-0 space-y-2 overflow-y-auto px-4 pb-2 scrollbar-thin">
                {videoLoading ? (
                  <>
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="animate-pulse rounded-xl border border-violet-100 dark:border-violet-800/20 p-4">
                        <div className="h-4 bg-muted rounded-lg w-16 mb-2" />
                        <div className="h-3 bg-muted rounded-lg w-full" />
                        <div className="h-3 bg-muted rounded-lg w-2/3 mt-1" />
                      </div>
                    ))}
                  </>
                ) : filteredAnnotations.length === 0 ? (
                  <div className="text-center py-12">
                    <MessageSquare className="w-8 h-8 text-violet-300 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">
                      {annotationUserFilter ? t('annotate.noAnnotationsUser') : t('annotate.noAnnotationsYet')}
                    </p>
                  </div>
                ) : (
                  <AnimatePresence>
                    {filteredAnnotations.map((annotation) => (
                      <motion.div
                        key={annotation.id}
                        data-annotation-id={annotation.id}
                        layout
                        className="rounded-xl transition-all duration-300"
                      >
                        <AnnotationItem
                          id={annotation.id}
                          content={annotation.content}
                          category={annotation.category}
                          timestamp={annotation.timestamp}
                          endTime={annotation.endTime}
                          commentCount={annotation._count?.comments}
                          videoId={currentVideo.id}
                          onTimestampClick={() => { handleSegmentPlay(annotation); setMobileSidebarOpen(false) }}
                          onSave={isReadOnly ? undefined : handleSaveAnnotation}
                          onTimeChange={isReadOnly ? undefined : handleTimeChange}
                          onDelete={isReadOnly ? undefined : handleDeleteAnnotation}
                          onHide={isReadOnly ? undefined : handleHideAnnotation}
                          isOwn={annotation.userId === userId}
                          readOnly={isReadOnly}
                          currentTime={currentTime}
                          contextMenuState={contextMenu}
                          onContextMenu={handleContextMenu}
                          onContextMenuClose={closeContextMenu}
                        />
                        <div className="px-3 pb-2 pt-1">
                          <ReactionBar
                            annotationId={annotation.id}
                            reactions={annotation.reactions || []}
                            currentUserId={userId}
                          />
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>

              {/* Mobile: sticky annotation input at bottom */}
              {!isReadOnly && currentVideo && (
                <div className="flex-shrink-0 border-t border-violet-100 dark:border-violet-800/20 bg-background p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-violet-500" />
                    <span className="text-xs font-medium text-foreground">{t('annotate.newAnnotation')}</span>
                    <span className="text-[10px] font-mono text-muted-foreground ml-auto">{formatTimestamp(currentTime)}</span>
                    <div>
                      <CategoryPicker value={newCategory} onChange={setNewCategory} />
                    </div>
                  </div>
                  <TimeRangeInput
                    startTime={newStart}
                    endTime={newEnd}
                    onStartChange={setNewStart}
                    onEndChange={setNewEnd}
                    currentLabel={formatTimestamp(currentTime)}
                  />
                  <div className="flex gap-2">
                    <textarea
                      value={newAnnotation}
                      onChange={(e) => setNewAnnotation(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={t('annotate.typeAnnotation')}
                      rows={2}
                      className="flex-1 px-3 py-2 text-sm rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none transition-all min-h-[44px]"
                    />
                    <button
                      onClick={handleAddAnnotation}
                      disabled={saving || !newAnnotation.trim()}
                      className="p-3 rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 self-end min-w-[44px] min-h-[44px] flex items-center justify-center"
                      aria-label={t('annotate.addAnnotation')}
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
            </motion.div>
          </>
        )}
      </AnimatePresence>
      </>
      )}
    </div>
  )
}