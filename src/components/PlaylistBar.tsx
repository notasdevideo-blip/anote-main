'use client'

import { useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  ListMusic,
  X,
  PlayCircle,
  MessageSquare,
} from 'lucide-react'
import { useAppStore, type PlaylistVideoItem } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

export function PlaylistBar() {
  const {
    currentPlaylist,
    setCurrentPlaylist,
    playlistVideoIndex,
    setPlaylistVideoIndex,
    currentVideo,
    setCurrentVideo,
    setCurrentAnnotations,
    userId,
  } = useAppStore()

  const items = currentPlaylist?.items || []
  const currentIndex = playlistVideoIndex
  const totalItems = items.length
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < totalItems - 1
  const scrollRef = useRef<HTMLDivElement>(null)

  // Navigate to a specific video in the playlist
  const navigateTo = useCallback(async (index: number) => {
    if (index < 0 || index >= items.length) return
    const item = items[index]
    if (!item) return

    setPlaylistVideoIndex(index)
    try {
      const [videoData, annotationsData] = await Promise.all([
        apiFetch(`/api/videos/${item.video.id}`),
        apiFetch(`/api/videos/${item.video.id}/annotations`),
      ])
      setCurrentVideo({
        id: videoData.id,
        youtubeUrl: videoData.youtubeUrl,
        youtubeId: videoData.youtubeId,
        title: videoData.title,
        thumbnailUrl: videoData.thumbnailUrl,
        filePath: videoData.filePath || '',
        fileSize: videoData.fileSize || 0,
        folderId: videoData.folderId || null,
        userId: userId || '',
        createdAt: videoData.createdAt,
        updatedAt: videoData.updatedAt,
        _count: videoData._count || { annotations: annotationsData.length },
      })
      setCurrentAnnotations(annotationsData)
    } catch (err) {
      console.error(err)
    }
  }, [items, userId, setCurrentVideo, setCurrentAnnotations, setPlaylistVideoIndex])

  const handlePrev = () => hasPrev && navigateTo(currentIndex - 1)
  const handleNext = () => hasNext && navigateTo(currentIndex + 1)

  // Scroll current item into view
  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const activeEl = container.querySelector('[data-active="true"]')
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
  }, [currentIndex])

  const handleClose = () => {
    setCurrentPlaylist(null)
    setPlaylistVideoIndex(0)
  }

  if (!currentPlaylist || items.length === 0) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="rounded-xl border border-indigo-100 dark:border-indigo-800/30 bg-gradient-to-r from-indigo-50/50 to-violet-50/50 dark:from-indigo-950/10 dark:to-violet-950/10 backdrop-blur-sm overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-indigo-100/60 dark:border-indigo-800/20">
        <ListMusic className="w-4 h-4 text-indigo-500 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">{currentPlaylist.name}</p>
          <p className="text-[10px] text-muted-foreground">
            {currentIndex + 1} / {totalItems}
          </p>
        </div>

        {/* Prev / Next buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={handlePrev}
            disabled={!hasPrev}
            className="p-1.5 rounded-lg border border-violet-100 dark:border-violet-800/30 text-muted-foreground hover:text-foreground hover:bg-white/60 dark:hover:bg-slate-900/60 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            title="Previous video"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleNext}
            disabled={!hasNext}
            className="p-1.5 rounded-lg border border-violet-100 dark:border-violet-800/30 text-muted-foreground hover:text-foreground hover:bg-white/60 dark:hover:bg-slate-900/60 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            title="Next video"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors ml-1"
            title="Exit playlist"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable video strip */}
      <div
        ref={scrollRef}
        className="flex gap-2 px-4 py-2.5 overflow-x-auto scrollbar-thin"
        style={{ scrollbarWidth: 'thin' }}
      >
        {items.map((item, idx) => {
          const isActive = idx === currentIndex
          const isCurrentVideo = currentVideo?.id === item.videoId
          return (
            <button
              key={item.id}
              data-active={isActive}
              onClick={() => navigateTo(idx)}
              className={cn(
                'flex items-center gap-2.5 px-3 py-2 rounded-lg border flex-shrink-0 transition-all duration-200 min-w-0 max-w-[220px]',
                isActive
                  ? 'border-indigo-300 dark:border-indigo-600/50 bg-white dark:bg-slate-900/60 shadow-sm'
                  : 'border-transparent hover:border-violet-200 dark:hover:border-violet-700/30 hover:bg-white/60 dark:hover:bg-slate-900/40'
              )}
            >
              {/* Index badge */}
              <span className={cn(
                'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0',
                isActive
                  ? 'bg-indigo-500 text-white'
                  : 'bg-muted text-muted-foreground'
              )}>
                {idx + 1}
              </span>

              {/* Thumbnail */}
              <div className="w-14 h-8 rounded overflow-hidden bg-muted flex-shrink-0 relative">
                {item.video.thumbnailUrl ? (
                  <img src={item.video.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <PlayCircle className="w-3.5 h-3.5 text-violet-300" />
                  </div>
                )}
                {isCurrentVideo && (
                  <div className="absolute inset-0 bg-indigo-500/20 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                  </div>
                )}
              </div>

              {/* Title */}
              <div className="flex-1 min-w-0 text-left">
                <p className={cn(
                  'text-[11px] leading-tight truncate',
                  isActive ? 'font-semibold text-foreground' : 'text-foreground/70'
                )}>
                  {item.video.title}
                </p>
                <div className="flex items-center gap-1 mt-0.5">
                  <MessageSquare className="w-2.5 h-2.5 text-muted-foreground" />
                  <span className="text-[9px] text-muted-foreground">{item.video._count.annotations}</span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </motion.div>
  )
}