'use client'

import { useEffect, useRef, useCallback } from 'react'
import { ChevronLeft, ChevronRight, X, Play } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { apiFetch, formatTimestamp } from '@/lib/api'
import { cn } from '@/lib/utils'

export function AnnotationPlaylistBar() {
  const {
    currentAnnotationPlaylist,
    setCurrentAnnotationPlaylist,
    annotationPlaylistIndex,
    setAnnotationPlaylistIndex,
    setCurrentVideo,
    setCurrentAnnotations,
    setView,
    userId,
  } = useAppStore()

  const scrollRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map())

  const items = currentAnnotationPlaylist?.items || []
  const currentItem = items[annotationPlaylistIndex] || null

  // Auto-scroll active item into view
  useEffect(() => {
    const el = itemRefs.current.get(annotationPlaylistIndex)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [annotationPlaylistIndex])

  const handleClose = () => {
    setCurrentAnnotationPlaylist(null)
    setAnnotationPlaylistIndex(0)
  }

  const loadVideoForItem = useCallback(async (index: number) => {
    const item = items[index]
    if (!item) return
    const videoId = item.annotation.videoId
    try {
      const videoData = await apiFetch(`/api/videos/${videoId}`)
      setCurrentVideo(videoData)
      const annotations = await apiFetch(`/api/videos/${videoId}/annotations`)
      setCurrentAnnotations(annotations)
    } catch {}
  }, [items, setCurrentVideo, setCurrentAnnotations])

  const goToIndex = async (index: number) => {
    if (index < 0 || index >= items.length) return
    setAnnotationPlaylistIndex(index)
    await loadVideoForItem(index)
  }

  const goNext = () => goToIndex(annotationPlaylistIndex + 1)
  const goPrev = () => goToIndex(annotationPlaylistIndex - 1)

  // Make goToIndex available for parent auto-advance
  useEffect(() => {
    if (currentAnnotationPlaylist) {
      ;(window as unknown as Record<string, (i: number) => Promise<void>>).__apGoToIndex = goToIndex
    }
    return () => {
      delete (window as unknown as Record<string, unknown>).__apGoToIndex
    }
  }, [currentAnnotationPlaylist, goToIndex])

  if (!currentAnnotationPlaylist || items.length === 0) return null

  const totalDuration = items.reduce((sum, item) => {
    const end = item.annotation.endTime ?? item.annotation.timestamp
    return sum + (end - item.annotation.timestamp)
  }, 0)

  return (
    <div className="rounded-xl border border-violet-200 dark:border-violet-700/50 bg-white dark:bg-slate-900 p-3 mb-4">
      {/* Header */}
      <div className="flex items-center gap-2 mb-2">
        <div className="w-6 h-6 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
          <Play className="w-3 h-3 text-violet-600 dark:text-violet-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">{currentAnnotationPlaylist.name}</p>
          <p className="text-[10px] text-muted-foreground">
            {annotationPlaylistIndex + 1} / {items.length}
            <span className="mx-1">·</span>
            Total: {formatTimestamp(totalDuration)}
          </p>
        </div>
        <button
          onClick={handleClose}
          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          title="Exit playlist"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable items */}
      <div className="flex items-center gap-1">
        <button
          onClick={goPrev}
          disabled={annotationPlaylistIndex === 0}
          className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div ref={scrollRef} className="flex-1 flex gap-1.5 overflow-x-auto scrollbar-thin py-1 px-0.5">
          {items.map((item, idx) => {
            const isActive = idx === annotationPlaylistIndex
            const time = formatTimestamp(item.annotation.timestamp)
            const endTime = item.annotation.endTime
            return (
              <button
                key={item.id}
                ref={(el) => { if (el) itemRefs.current.set(idx, el) }}
                onClick={() => goToIndex(idx)}
                className={cn(
                  'flex-shrink-0 relative rounded-lg border p-1.5 text-left transition-all min-w-[120px] max-w-[160px]',
                  isActive
                    ? 'border-violet-400 dark:border-violet-500 bg-violet-50 dark:bg-violet-900/30'
                    : 'border-transparent hover:border-violet-200 dark:hover:border-violet-800/50 hover:bg-violet-50/50 dark:hover:bg-violet-900/10'
                )}
              >
                <div className="flex items-center gap-1.5">
                  <span className={cn(
                    'w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0',
                    isActive
                      ? 'bg-violet-600 text-white'
                      : 'bg-violet-100 dark:bg-violet-900/30 text-violet-500'
                  )}>
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-foreground truncate leading-tight">{item.annotation.content}</p>
                    <p className="text-[9px] text-muted-foreground font-mono mt-0.5">
                      {time}{endTime != null && endTime > item.annotation.timestamp ? ` → ${formatTimestamp(endTime)}` : ''}
                    </p>
                  </div>
                </div>
                {isActive && (
                  <div className="absolute top-1 right-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />
                  </div>
                )}
              </button>
            )
          })}
        </div>

        <button
          onClick={goNext}
          disabled={annotationPlaylistIndex === items.length - 1}
          className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Current item detail */}
      {currentItem && (
        <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
          <span className="font-medium text-violet-600 dark:text-violet-400">Now playing:</span>
          <span className="truncate">{currentItem.annotation.content}</span>
          <span className="text-violet-400 mx-0.5">·</span>
          <span className="truncate text-violet-500 dark:text-violet-400">{currentItem.annotation.video.title}</span>
        </div>
      )}
    </div>
  )
}