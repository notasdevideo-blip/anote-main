'use client'

import { useRef, useEffect, useCallback, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play, Pause, Volume2, VolumeX,
  Maximize, Minimize, SkipBack, SkipForward,
  PictureInPicture2, Loader2, AlertCircle, Gauge,
  MessageSquare, Clock,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTimestamp } from '@/lib/api'
import { getCategoryDef } from '@/lib/categories'

/* ─── Types ─── */
export interface PlayerAnnotation {
  id: string
  content: string
  category?: string | null
  timestamp: number
  endTime?: number | null
}

interface NativeVideoPlayerProps {
  src: string
  onTimeUpdate?: (currentTime: number) => void
  onDurationChange?: (duration: number) => void
  onPlayStateChange?: (playing: boolean) => void
  className?: string
  seekToTime?: number | null
  playCommand?: number
  pauseCommand?: number
  /** Annotations to show as overlays & seek-bar markers */
  annotations?: PlayerAnnotation[]
  /** Currently playing segment annotation ID (from parent) */
  activeAnnotationId?: string | null
  /** Fired when user clicks an overlay annotation */
  onAnnotationClick?: (annotation: PlayerAnnotation) => void
}

const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

export function NativeVideoPlayer({
  src,
  onTimeUpdate,
  onDurationChange,
  onPlayStateChange,
  className,
  seekToTime,
  playCommand,
  pauseCommand,
  annotations = [],
  activeAnnotationId,
  onAnnotationClick,
}: NativeVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number>(0)
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const osdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [hovering, setHovering] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [pipActive, setPipActive] = useState(false)
  const [seekHover, setSeekHover] = useState<{ pct: number; time: number } | null>(null)

  // ── OSD flash message ──
  const [osd, setOsd] = useState<string | null>(null)
  const flashOsd = useCallback((msg: string) => {
    setOsd(msg)
    if (osdTimerRef.current) clearTimeout(osdTimerRef.current)
    osdTimerRef.current = setTimeout(() => setOsd(null), 1200)
  }, [])

  // ── Time tracking via rAF ──
  // Use a plain function stored in a ref to avoid the self-reference + useCallback issue
  const trackTime = useRef<() => void>(() => {})
  useEffect(() => {
    trackTime.current = () => {
      const v = videoRef.current
      if (!v) return
      if (!v.paused && !v.ended) {
        const t = v.currentTime
        setCurrentTime(t)
        onTimeUpdate?.(t)
      }
      if (v.buffered.length > 0) {
        setBuffered(v.buffered.end(v.buffered.length - 1))
      }
      rafRef.current = requestAnimationFrame(trackTime.current)
    }
  })

  useEffect(() => {
    rafRef.current = requestAnimationFrame(trackTime.current)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  // ── Imperative commands ──
  useEffect(() => {
    if (seekToTime == null) return
    const v = videoRef.current
    if (v) {
      v.currentTime = seekToTime
      setCurrentTime(seekToTime)
      onTimeUpdate?.(seekToTime)
    }
  }, [seekToTime, onTimeUpdate])

  useEffect(() => {
    if (playCommand == null) return
    videoRef.current?.play().catch((err) => { if (err.name !== 'NotAllowedError') console.error('Video play failed:', err) })
  }, [playCommand])

  useEffect(() => {
    if (pauseCommand == null) return
    videoRef.current?.pause()
  }, [pauseCommand])

  // ── Video event handlers ──
  const handlePlay = useCallback(() => {
    setPlaying(true)
    onPlayStateChange?.(true)
  }, [onPlayStateChange])
  const handlePause = useCallback(() => {
    setPlaying(false)
    onPlayStateChange?.(false)
  }, [onPlayStateChange])
  const handleEnded = useCallback(() => {
    setPlaying(false)
    onPlayStateChange?.(false)
  }, [onPlayStateChange])
  const handleWaiting = useCallback(() => setWaiting(true), [])
  const handleCanPlay = useCallback(() => setWaiting(false), [])

  const handleLoadedMetadata = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    const d = v.duration
    if (isFinite(d) && d > 0) {
      setDuration(d)
      onDurationChange?.(d)
    }
    setLoaded(true)
  }, [onDurationChange])

  const handleError = useCallback(() => {
    setError('Failed to load video. Check the file format and try again.')
    setWaiting(false)
  }, [])

  // ── Controls ──
  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) v.play().catch((err) => { if (err.name !== 'NotAllowedError') console.error('Video play failed:', err) })
    else v.pause()
  }, [])

  const handleSeek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const t = parseFloat(e.target.value)
    const v = videoRef.current
    if (v) v.currentTime = t
    setCurrentTime(t)
    onTimeUpdate?.(t)
  }, [onTimeUpdate])

  const skipSec = useCallback((delta: number) => {
    const v = videoRef.current
    if (!v) return
    const t = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta))
    v.currentTime = t
    setCurrentTime(t)
    onTimeUpdate?.(t)
    flashOsd(delta > 0 ? `+${delta}s` : `${delta}s`)
  }, [onTimeUpdate, flashOsd])

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    setVolume(val)
    if (videoRef.current) videoRef.current.volume = val
    if (val > 0) setMuted(false)
    flashOsd(`Volume ${Math.round(val * 100)}%`)
  }, [flashOsd])

  const toggleMute = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.muted || v.volume === 0) {
      v.muted = false
      v.volume = volume || 0.5
      setMuted(false)
      setVolume(v.volume)
      flashOsd('Unmuted')
    } else {
      v.muted = true
      setMuted(true)
      flashOsd('Muted')
    }
  }, [volume, flashOsd])

  const cyclePlaybackRate = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate)
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length]
    setPlaybackRate(next)
    if (videoRef.current) videoRef.current.playbackRate = next
    flashOsd(`Speed: ${next}x`)
  }, [playbackRate, flashOsd])

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (!document.fullscreenElement) {
      el.requestFullscreen().then(() => setFullscreen(true)).catch((err) => console.warn('Fullscreen request failed:', err))
    } else {
      document.exitFullscreen().then(() => setFullscreen(false)).catch((err) => console.warn('Fullscreen exit failed:', err))
    }
  }, [])

  const togglePip = useCallback(async () => {
    const v = videoRef.current
    if (!v || !(document as any).pictureInPictureEnabled) return
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture()
        setPipActive(false)
      } else {
        await v.requestPictureInPicture()
        setPipActive(true)
      }
    } catch {}
  }, [])

  // Listen for PiP events
  useEffect(() => {
    const handleEnter = () => setPipActive(true)
    const handleLeave = () => setPipActive(false)
    const v = videoRef.current
    v?.addEventListener('enterpictureinpicture', handleEnter)
    v?.addEventListener('leavepictureinpicture', handleLeave)
    return () => {
      v?.removeEventListener('enterpictureinpicture', handleEnter)
      v?.removeEventListener('leavepictureinpicture', handleLeave)
    }
  }, [loaded])

  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  // ── Double-click for fullscreen ──
  const handleVideoClick = useCallback(() => {
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current)
      clickTimerRef.current = null
      toggleFullscreen()
    } else {
      clickTimerRef.current = setTimeout(() => {
        clickTimerRef.current = null
        togglePlay()
      }, 250)
    }
  }, [togglePlay, toggleFullscreen])

  // ── Keyboard shortcuts ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const el = containerRef.current
      if (!el?.contains(document.activeElement) && !document.fullscreenElement) return
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return

      switch (e.key) {
        case ' ':
        case 'k':
        case 'K':
          e.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          e.preventDefault()
          skipSec(e.shiftKey ? -10 : -5)
          break
        case 'ArrowRight':
          e.preventDefault()
          skipSec(e.shiftKey ? 10 : 5)
          break
        case 'ArrowUp':
          e.preventDefault()
          handleVolumeChange({ target: { value: String(Math.min(1, volume + 0.05)) } } as any)
          break
        case 'ArrowDown':
          e.preventDefault()
          handleVolumeChange({ target: { value: String(Math.max(0, volume - 0.05)) } } as any)
          break
        case 'm':
        case 'M':
          e.preventDefault()
          toggleMute()
          break
        case 'f':
        case 'F':
          e.preventDefault()
          toggleFullscreen()
          break
        case 'p':
        case 'P':
          e.preventDefault()
          togglePip()
          break
        case '>':
          e.preventDefault()
          cyclePlaybackRate()
          break
        case '<':
          e.preventDefault()
          {
            const idx = PLAYBACK_RATES.indexOf(playbackRate)
            const prev = PLAYBACK_RATES[(idx - 1 + PLAYBACK_RATES.length) % PLAYBACK_RATES.length]
            setPlaybackRate(prev)
            if (videoRef.current) videoRef.current.playbackRate = prev
            flashOsd(`Speed: ${prev}x`)
          }
          break
        case 'j':
        case 'J':
          e.preventDefault()
          skipSec(-10)
          break
        case 'l':
        case 'L':
          e.preventDefault()
          skipSec(10)
          break
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [togglePlay, skipSec, volume, handleVolumeChange, toggleMute, toggleFullscreen, togglePip, cyclePlaybackRate, playbackRate, flashOsd])

  // Auto-hide controls
  const resetControlsTimer = useCallback(() => {
    setShowControls(true)
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current)
    if (playing && !hovering) {
      controlsTimerRef.current = setTimeout(() => setShowControls(false), 2500)
    }
  }, [playing, hovering])

  useEffect(() => {
    if (!playing) {
      setShowControls(true)
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current)
      return
    }
    resetControlsTimer()
    return () => { if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current) }
  }, [playing, resetControlsTimer])

  // ── Seek bar hover preview ──
  const handleSeekBarMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    setSeekHover({ pct, time: pct * duration })
  }, [duration])

  // ── Annotation overlay: find which annotation(s) are active at currentTime ──
  const activeOverlays = useMemo(() => {
    return annotations.filter((a) => {
      const end = a.endTime ?? a.timestamp + 5
      return currentTime >= a.timestamp - 0.3 && currentTime <= end + 0.5
    })
  }, [annotations, currentTime])

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className={cn('relative w-full overflow-hidden rounded-xl bg-black shadow-2xl group outline-none focus-visible:ring-2 focus-visible:ring-violet-500', className)}
      onMouseEnter={() => { setHovering(true); resetControlsTimer() }}
      onMouseLeave={() => { setHovering(false); setSeekHover(null); resetControlsTimer() }}
      onMouseMove={resetControlsTimer}
    >
      <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
        <video
          ref={videoRef}
          src={src}
          className="absolute inset-0 w-full h-full object-contain"
          playsInline
          onPlay={handlePlay}
          onPause={handlePause}
          onEnded={handleEnded}
          onWaiting={handleWaiting}
          onCanPlay={handleCanPlay}
          onLoadedMetadata={handleLoadedMetadata}
          onError={handleError}
          onClick={handleVideoClick}
        />

        {/* Initial loading state (before metadata) */}
        {!loaded && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 gap-3">
            <Loader2 className="w-10 h-10 text-violet-400 animate-spin" />
            <p className="text-xs text-white/60">Loading video...</p>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 z-10 gap-3 p-6">
            <AlertCircle className="w-10 h-10 text-red-400" />
            <p className="text-sm text-white/80 text-center max-w-xs">{error}</p>
          </div>
        )}

        {/* Buffering spinner */}
        {waiting && loaded && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 z-10">
            <div className="w-10 h-10 border-3 border-white/30 border-t-violet-500 rounded-full animate-spin" />
          </div>
        )}

        {/* Big center play button (when paused and loaded) */}
        {!playing && loaded && !error && (
          <button
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center z-10 group/play"
          >
            <div className="w-16 h-16 rounded-full bg-white/90 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center shadow-xl transition-transform duration-200 group-hover/play:scale-110">
              <Play className="w-7 h-7 text-violet-600 dark:text-violet-400 ml-1" fill="currentColor" />
            </div>
          </button>
        )}

        {/* OSD flash message */}
        {osd && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
            <div className="px-4 py-2 rounded-lg bg-black/70 backdrop-blur-sm text-white text-sm font-medium">
              {osd}
            </div>
          </div>
        )}

        {/* ─── Annotation overlays ─── */}
        <AnimatePresence mode="wait">
          {activeOverlays.length > 0 && !error && (
            <motion.div
              key={activeOverlays[0].id}
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className={cn(
                'absolute bottom-16 left-3 right-3 sm:left-4 sm:right-4 sm:bottom-[72px] z-20 pointer-events-auto',
              )}
            >
              <div
                onClick={() => activeOverlays[0] && onAnnotationClick?.(activeOverlays[0])}
                className={cn(
                  'cursor-pointer rounded-xl backdrop-blur-md border p-3 max-h-32 overflow-hidden shadow-xl transition-shadow hover:shadow-2xl',
                )}
                style={{
                  background: 'rgba(0,0,0,0.72)',
                  borderColor: activeOverlays[0] ? getCategoryDef(activeOverlays[0].category || 'note').dotColor + '60' : 'rgba(255,255,255,0.15)',
                }}
              >
                <div className="flex items-start gap-2.5">
                  {/* Category icon */}
                  <span className="text-sm mt-0.5 flex-shrink-0">
                    {activeOverlays[0] ? getCategoryDef(activeOverlays[0].category || 'note').icon : ''}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {activeOverlays[0]?.category && (
                        <span
                          className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded"
                          style={{
                            color: getCategoryDef(activeOverlays[0].category).dotColor,
                            background: getCategoryDef(activeOverlays[0].category).dotColor + '20',
                          }}
                        >
                          {getCategoryDef(activeOverlays[0].category).shortLabel}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-white/50">
                        {formatTimestamp(activeOverlays[0]?.timestamp ?? 0)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-white/90 leading-relaxed line-clamp-3">
                      {activeOverlays[0]?.content}
                    </p>
                  </div>
                  {/* Click hint */}
                  <MessageSquare className="w-3.5 h-3.5 text-white/30 flex-shrink-0 mt-0.5" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── Annotation count badge (top-left, when no overlay) ─── */}
        {annotations.length > 0 && activeOverlays.length === 0 && loaded && !error && (
          <div
            className={cn(
              'absolute top-3 left-3 z-20',
              showControls || !playing ? 'opacity-100' : 'opacity-0 transition-opacity duration-300',
            )}
          >
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-sm text-white/70 text-[11px] font-medium">
              <MessageSquare className="w-3 h-3" />
              {annotations.length} annotation{annotations.length !== 1 ? 's' : ''}
            </div>
          </div>
        )}

        {/* Controls overlay */}
        <div
          className={cn(
            'absolute inset-0 flex flex-col justify-end z-20 transition-opacity duration-300',
            showControls || !playing ? 'opacity-100' : 'opacity-0 pointer-events-none'
          )}
        >
          {/* Gradient background */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />

          {/* Bottom controls */}
          <div className="relative px-3 pb-3 pt-10 space-y-2">
            {/* Seek bar with annotation markers */}
            <div
              className="relative group/seek h-6 flex items-center cursor-pointer"
              onMouseMove={handleSeekBarMove}
              onMouseLeave={() => setSeekHover(null)}
            >
              <div className="w-full h-1 group-hover/seek:h-2 transition-all rounded-full bg-white/20 overflow-hidden relative">
                {/* Buffered */}
                <div
                  className="absolute inset-y-0 left-0 bg-white/30 rounded-full transition-none"
                  style={{ width: `${bufferedPct}%` }}
                />
                {/* Progress */}
                <div
                  className="absolute inset-y-0 left-0 bg-violet-500 rounded-full transition-none"
                  style={{ width: `${progress}%` }}
                />
                {/* Annotation markers */}
                {annotations.map((a) => {
                  const pct = duration > 0 ? (a.timestamp / duration) * 100 : 0
                  const isActive = a.id === activeAnnotationId
                  const dotColor = getCategoryDef(a.category || 'note').dotColor
                  return (
                    <div
                      key={a.id}
                      className={cn(
                        'absolute top-1/2 -translate-y-1/2 rounded-full transition-all',
                        isActive ? 'w-2 h-2.5 -ml-1 z-10 ring-1 ring-white/60' : 'w-1.5 h-1.5 -ml-[3px] opacity-60 hover:opacity-100 hover:scale-150',
                      )}
                      style={{
                        left: `${pct}%`,
                        backgroundColor: dotColor,
                      }}
                      title={`${a.category ? getCategoryDef(a.category).shortLabel + ': ' : ''}${a.content.slice(0, 60)}`}
                    />
                  )
                })}
                {/* Seek hover thumb */}
                {seekHover && (
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-violet-500 rounded-full shadow-lg opacity-0 group-hover/seek:opacity-100 transition-opacity pointer-events-none"
                    style={{ left: `calc(${seekHover.pct * 100}% - 7px)` }}
                  />
                )}
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.01}
                  value={currentTime}
                  onChange={handleSeek}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  style={{ top: '-8px', height: 'calc(100% + 16px)' }}
                />
              </div>
              {/* Seek hover tooltip */}
              {seekHover && duration > 0 && (
                <div
                  className="absolute bottom-full mb-1.5 px-2 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono whitespace-nowrap pointer-events-none opacity-0 group-hover/seek:opacity-100 transition-opacity"
                  style={{ left: `${seekHover.pct * 100}%`, transform: 'translateX(-50%)' }}
                >
                  {formatTimestamp(seekHover.time)}
                </div>
              )}
            </div>

            {/* Controls row */}
            <div className="flex items-center gap-1.5 text-white">
              {/* Play/Pause */}
              <button onClick={togglePlay} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors" aria-label={playing ? 'Pause' : 'Play'}>
                {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" fill="currentColor" />}
              </button>

              {/* Skip back 10s */}
              <button onClick={() => skipSec(-10)} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors" aria-label="Back 10s">
                <SkipBack className="w-4 h-4" />
              </button>

              {/* Skip forward 10s */}
              <button onClick={() => skipSec(10)} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors" aria-label="Forward 10s">
                <SkipForward className="w-4 h-4" />
              </button>

              {/* Volume */}
              <div className="flex items-center gap-1 group/vol">
                <button onClick={toggleMute} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors" aria-label="Mute">
                  {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <div className="w-0 group-hover/vol:w-16 overflow-hidden transition-all duration-200 relative">
                  <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white/80 rounded-full"
                      style={{ width: `${(muted ? 0 : volume) * 100}%` }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={muted ? 0 : volume}
                      onChange={handleVolumeChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Time display */}
              <span className="text-xs font-mono tabular-nums select-none px-1.5">
                {formatTimestamp(currentTime)} / {formatTimestamp(duration)}
              </span>

              <div className="flex-1" />

              {/* Playback speed */}
              <button
                onClick={cyclePlaybackRate}
                className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 transition-colors text-xs font-mono"
                aria-label="Playback speed"
                title="Change speed (> / <)"
              >
                <Gauge className="w-3.5 h-3.5" />
                <span className={playbackRate !== 1 ? 'text-violet-400' : 'text-white/80'}>{playbackRate}x</span>
              </button>

              {/* PiP */}
              <button
                onClick={togglePip}
                className={cn(
                  'p-1.5 rounded-lg hover:bg-white/10 transition-colors',
                  pipActive && 'text-violet-400'
                )}
                aria-label="Picture in Picture"
                title="Picture-in-Picture (P)"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>

              {/* Fullscreen */}
              <button onClick={toggleFullscreen} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors" aria-label="Fullscreen" title="Fullscreen (F)">
                {fullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}