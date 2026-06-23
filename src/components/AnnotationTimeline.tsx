'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { formatTimestamp } from '@/lib/api'
import { getTagById } from '@/lib/tags'
import { cn } from '@/lib/utils'

interface Annotation {
  id: string
  content: string
  timestamp: number
  category?: string
}

interface AnnotationTimelineProps {
  annotations: Annotation[]
  currentTime: number
  duration: number
  onSeek: (time: number) => void
  className?: string
}

export function AnnotationTimeline({
  annotations,
  currentTime,
  duration,
  onSeek,
  className,
}: AnnotationTimelineProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [hoverX, setHoverX] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)

  const sorted = [...annotations].sort((a, b) => a.timestamp - b.timestamp)
  const effectiveDuration = duration || Math.max(...sorted.map((a) => a.timestamp), 60) + 10

  const timeToPercent = useCallback(
    (time: number) => Math.min(100, Math.max(0, (time / effectiveDuration) * 100)),
    [effectiveDuration]
  )

  const handleTrackClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!trackRef.current) return
      const rect = trackRef.current.getBoundingClientRect()
      const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      onSeek(fraction * effectiveDuration)
    },
    [effectiveDuration, onSeek]
  )

  const handleDragStart = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      setIsDragging(true)
      if (!trackRef.current) return
      const rect = trackRef.current.getBoundingClientRect()
      const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      onSeek(fraction * effectiveDuration)
    },
    [effectiveDuration, onSeek]
  )

  useEffect(() => {
    if (!isDragging) return

    const handleDragMove = (e: MouseEvent) => {
      if (!trackRef.current) return
      const rect = trackRef.current.getBoundingClientRect()
      const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      onSeek(fraction * effectiveDuration)
    }

    const handleDragEnd = () => {
      setIsDragging(false)
    }

    window.addEventListener('mousemove', handleDragMove)
    window.addEventListener('mouseup', handleDragEnd)
    return () => {
      window.removeEventListener('mousemove', handleDragMove)
      window.removeEventListener('mouseup', handleDragEnd)
    }
  }, [isDragging, effectiveDuration, onSeek])

  const handleMarkerEnter = useCallback((id: string, e: React.MouseEvent) => {
    setHoveredId(id)
    if (trackRef.current) {
      const rect = trackRef.current.getBoundingClientRect()
      setHoverX(e.clientX - rect.left)
    }
  }, [])

  const handleMarkerMove = useCallback(
    (e: React.MouseEvent) => {
      if (!hoveredId || !trackRef.current) return
      const rect = trackRef.current.getBoundingClientRect()
      setHoverX(e.clientX - rect.left)
    },
    [hoveredId]
  )

  const hoveredAnnotation = sorted.find((a) => a.id === hoveredId)
  const hoveredTag = hoveredAnnotation ? getTagById(hoveredAnnotation.category || 'note') : getTagById('note')

  if (sorted.length === 0) return null

  return (
    <div className={cn('relative', className)}>
      <div
        ref={trackRef}
        className="relative w-full h-10 cursor-pointer group"
        onMouseDown={handleDragStart}
        onClick={handleTrackClick}
        role="slider"
        aria-label="Annotation timeline"
        aria-valuemin={0}
        aria-valuemax={effectiveDuration}
        aria-valuenow={currentTime}
        tabIndex={0}
      >
        {/* Track background */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-violet-100 dark:bg-violet-900/30 transition-all group-hover:h-2.5" />

        {/* Played portion */}
        <motion.div
          className="absolute top-1/2 -translate-y-1/2 left-0 h-2 rounded-full bg-gradient-to-r from-violet-500 to-purple-500 group-hover:h-2.5 transition-all"
          style={{ width: `${timeToPercent(currentTime)}%` }}
          layout
        />

        {/* Progress head */}
        <motion.div
          className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 border-violet-500 shadow-lg shadow-violet-500/30 opacity-0 group-hover:opacity-100 transition-opacity z-20 pointer-events-none"
          style={{ left: `${timeToPercent(currentTime)}%`, marginLeft: '-8px' }}
          layout
        />

        {/* Annotation markers */}
        {sorted.map((annotation, idx) => {
          const pct = timeToPercent(annotation.timestamp)
          const isHovered = hoveredId === annotation.id
          const isNearest =
            !hoveredId &&
            sorted.every(
              (a) => Math.abs(a.timestamp - currentTime) >= Math.abs(annotation.timestamp - currentTime)
            )
          const tag = getTagById(annotation.category || 'note')

          return (
            <motion.button
              key={annotation.id}
              className={cn(
                'absolute top-1/2 z-10 focus:outline-none',
              )}
              style={{ left: `${pct}%`, marginLeft: '-8px', transform: 'translateY(-50%)' }}
              onMouseEnter={(e) => handleMarkerEnter(annotation.id, e)}
              onMouseMove={handleMarkerMove}
              onMouseLeave={() => setHoveredId(null)}
              onClick={(e) => {
                e.stopPropagation()
                onSeek(annotation.timestamp)
              }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: idx * 0.04, type: 'spring', stiffness: 400, damping: 20 }}
              aria-label={`Annotation at ${formatTimestamp(annotation.timestamp)}: ${annotation.content}`}
            >
              {/* Outer pulse ring for nearest marker */}
              {isNearest && !isHovered && (
                <motion.div
                  className={cn('absolute -inset-2 rounded-full', tag.timelineRing)}
                  animate={{ scale: [1, 1.8], opacity: [0.6, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
                />
              )}

              {/* Marker dot */}
              <motion.div
                className={cn(
                  'relative rounded-full transition-colors duration-200',
                  isHovered
                    ? 'w-5 h-5'
                    : isNearest
                      ? 'w-4 h-4'
                      : 'w-3 h-3',
                  tag.timelineColor
                )}
                whileHover={{ scale: 1.3 }}
                whileTap={{ scale: 0.9 }}
              >
                {/* Inner dot highlight */}
                <div className="absolute inset-1 rounded-full bg-white/40" />
              </motion.div>
            </motion.button>
          )
        })}

        {/* Hover tooltip */}
        <AnimatePresence>
          {hoveredAnnotation && (
            <motion.div
              initial={{ opacity: 0, y: 4, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute z-30 pointer-events-none"
              style={{
                left: `${hoverX}px`,
                transform: 'translateX(-50%)',
                bottom: 'calc(50% + 14px)',
              }}
            >
              <div className="relative mb-2">
                {/* Tooltip arrow */}
                <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-violet-800 dark:border-t-violet-700" />
                <div className="w-56 rounded-xl bg-violet-900 dark:bg-violet-800 text-white px-3.5 py-2.5 shadow-xl shadow-violet-900/30">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className={cn('w-1.5 h-1.5 rounded-full', hoveredTag.timelineDot)} />
                    <span className="text-[10px] font-mono font-semibold text-violet-300 uppercase tracking-wide">
                      {formatTimestamp(hoveredAnnotation.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-violet-100 line-clamp-3 break-words">
                    {hoveredAnnotation.content}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Time labels */}
      <div className="flex justify-between mt-1 px-0.5">
        <span className="text-[10px] font-mono text-muted-foreground">
          {formatTimestamp(0)}
        </span>
        <span className="text-[10px] font-mono text-muted-foreground">
          {formatTimestamp(effectiveDuration)}
        </span>
      </div>
    </div>
  )
}