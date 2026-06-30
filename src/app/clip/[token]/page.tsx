'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Film,
  Play,
  RotateCcw,
  Share2,
  Copy,
  Check,
  Clock,
  ExternalLink,
} from 'lucide-react'
import { apiFetch, formatTimestamp } from '@/lib/api'
import { YouTubePlayer } from '@/components/YouTubePlayer'
import { NativeVideoPlayer } from '@/components/NativeVideoPlayer'
import { cn } from '@/lib/utils'

interface ClipData {
  id: string
  token: string
  title: string
  content: string
  startTime: number
  endTime: number
  createdAt: string
  video: {
    id: string
    youtubeId: string
    title: string
    thumbnailUrl: string
    filePath?: string
  }
  user: {
    id: string
    name: string
  }
}

export default function ClipPage() {
  const params = useParams()
  const router = useRouter()
  const token = params.token as string

  const [clip, setClip] = useState<ClipData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentTime, setCurrentTime] = useState(0)
  const [videoDuration, setVideoDuration] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [copied, setCopied] = useState(false)
  const segmentPausedRef = useRef(false)
  const segmentStartingRef = useRef(false)
  const hasAutoPlayedRef = useRef(false)

  // Imperative commands for NativeVideoPlayer
  const [nativeSeekTo, setNativeSeekTo] = useState<number | null>(null)
  const [nativePlayCmd, setNativePlayCmd] = useState(0)
  const [nativePauseCmd, setNativePauseCmd] = useState(0)

  const isNativeVideo = Boolean(clip?.video.filePath)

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
    setPlaying(true)
    setEnded(false)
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
    setPlaying(false)
  }, [isNativeVideo])

  // Load clip data
  useEffect(() => {
    async function load() {
      try {
        setLoading(true)
        const data = await apiFetch(`/api/clips/${token}`)
        setClip(data)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load clip'
        // Provide a friendlier message for access denied
        if (msg.includes('Access denied')) {
          setError('You do not have permission to view this clip. Access is inherited from the parent video\'s sharing settings.')
        } else {
          setError(msg)
        }
      } finally {
        setLoading(false)
      }
    }
    if (token) load()
  }, [token])

  // Auto-play the clip segment once video is ready
  useEffect(() => {
    if (!clip || hasAutoPlayedRef.current || videoDuration === 0) return
    hasAutoPlayedRef.current = true
    segmentStartingRef.current = true
    const timer = setTimeout(() => {
      seekTo(clip.startTime)
      setTimeout(() => {
        playVideo()
        setTimeout(() => { segmentStartingRef.current = false }, 600)
      }, 400)
    }, 600)
    return () => clearTimeout(timer)
  }, [clip, videoDuration, seekTo, playVideo])

  // Enforce segment bounds
  useEffect(() => {
    if (!clip || ended) return
    // Skip checks while seeking to the start of the clip
    if (segmentStartingRef.current) return
    const { startTime, endTime } = clip

    // Reached end time — pause and mark ended
    if (!segmentPausedRef.current && currentTime >= endTime - 0.2 && currentTime <= endTime + 1.5) {
      segmentPausedRef.current = true
      pauseVideo()
      setPlaying(false)
      setEnded(true)
      return
    }

    // Went past end time — seek back and pause
    if (currentTime > endTime + 1.5) {
      pauseVideo()
      seekTo(endTime)
      segmentPausedRef.current = true
      setPlaying(false)
      setEnded(true)
      return
    }

    // User seeked before start — snap to start
    if (currentTime < startTime - 0.5 && playing) {
      seekTo(startTime)
      pauseVideo()
      segmentPausedRef.current = true
      setPlaying(false)
      return
    }
  }, [currentTime, clip, ended, pauseVideo, seekTo, playing])

  // Listen for YouTube state changes via message event (only relevant for YouTube)
  useEffect(() => {
    if (isNativeVideo) return
    const handler = (event: MessageEvent) => {
      if (event.data?.event === 'onStateChange') {
        if (event.data.info === 1) {
          setPlaying(true)
        } else {
          setPlaying(false)
        }
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [isNativeVideo])

  const handleReplay = () => {
    if (!clip) return
    segmentPausedRef.current = false
    segmentStartingRef.current = true
    setEnded(false)
    seekTo(clip.startTime)
    setTimeout(() => {
      playVideo()
      setTimeout(() => { segmentStartingRef.current = false }, 600)
    }, 300)
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  const clipDuration = clip ? clip.endTime - clip.startTime : 0

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center mb-4 shadow-lg shadow-violet-500/30 animate-pulse">
          <Film className="w-7 h-7 text-white" />
        </div>
        <p className="text-sm text-muted-foreground animate-pulse">Loading clip...</p>
      </div>
    )
  }

  // Error state
  if (error || !clip) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10 p-6">
        <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
          <Film className="w-8 h-8 text-red-500" />
        </div>
        <h2 className="text-lg font-semibold text-foreground mb-2">Clip Not Found</h2>
        <p className="text-sm text-muted-foreground text-center max-w-sm mb-6">
          {error || 'This clip may have been deleted or the link is invalid.'}
        </p>
        <button
          onClick={() => router.push('/')}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all"
        >
          Go to OMNI
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10">
      {/* Top bar */}
      <header className="sticky top-0 z-30 h-14 flex items-center gap-3 px-4 md:px-6 border-b border-violet-100/50 dark:border-violet-800/10 bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl">
        <button
          onClick={() => router.push('/')}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          aria-label="Go to OMNI"
        >
          <ArrowLeft className="w-4 h-4 text-muted-foreground" />
        </button>
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Film className="w-4 h-4 text-violet-500 flex-shrink-0" />
          <h2 className="text-sm font-semibold text-foreground truncate">{clip.title}</h2>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-violet-100 dark:border-violet-800/30 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>
      </header>

      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <div className="space-y-6">
          {/* Video player with segment banner */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {/* Segment indicator bar */}
            <div className={cn(
              'flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-medium',
              ended
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
                : 'bg-violet-600 text-white'
            )}>
              {ended ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clip ended</span>
                </>
              ) : (
                <>
                  <div className={cn('w-2 h-2 rounded-full', playing ? 'bg-white animate-pulse' : 'bg-white/50')} />
                  <span>Clip: <span className="font-mono">{formatTimestamp(clip.startTime)} &rarr; {formatTimestamp(clip.endTime)}</span></span>
                  {playing && (
                    <button
                      onClick={() => { pauseVideo(); segmentPausedRef.current = true; }}
                      className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 transition-colors"
                    >
                      Pause
                    </button>
                  )}
                </>
              )}
            </div>

            {isNativeVideo ? (
              <NativeVideoPlayer
                src={clip.video.filePath!}
                onTimeUpdate={setCurrentTime}
                onDurationChange={setVideoDuration}
                seekToTime={nativeSeekTo}
                playCommand={nativePlayCmd}
                pauseCommand={nativePauseCmd}
                className="rounded-t-none"
              />
            ) : (
              <YouTubePlayer
                youtubeId={clip.video.youtubeId}
                onTimeUpdate={setCurrentTime}
                onDurationChange={setVideoDuration}
                className="rounded-t-none"
              />
            )}

            {/* Controls bar */}
            <div className="flex items-center justify-between rounded-b-xl border border-t-0 border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm px-4 py-3">
              <div className="flex items-center gap-3">
                {!ended ? (
                  <button
                    onClick={playing ? () => { pauseVideo(); segmentPausedRef.current = true; } : () => { segmentPausedRef.current = false; playVideo(); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-sm hover:shadow-md transition-all active:scale-95"
                  >
                    {playing ? 'Pause' : <><Play className="w-3 h-3" /> Play</>}
                  </button>
                ) : (
                  <button
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-sm hover:shadow-md transition-all active:scale-95"
                  >
                    <RotateCcw className="w-3 h-3" /> Replay
                  </button>
                )}
                <button
                  onClick={() => { seekTo(clip.startTime); segmentPausedRef.current = true; pauseVideo(); setEnded(false); }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:bg-muted transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" /> Reset
                </button>
              </div>

              {/* Progress bar */}
              <div className="flex-1 mx-4 max-w-xs">
                <div className="h-1.5 rounded-full bg-violet-100 dark:bg-violet-900/30 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, ((currentTime - clip.startTime) / clipDuration) * 100))}%` }}
                  />
                </div>
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {formatTimestamp(Math.max(0, currentTime - clip.startTime))}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {formatTimestamp(clipDuration)}
                  </span>
                </div>
              </div>

              {/* Time badge */}
              <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400">
                <Clock className="w-3 h-3" />
                <span className="text-[10px] font-mono font-medium">{formatTimestamp(clipDuration)}</span>
              </div>
            </div>
          </motion.div>

          {/* Clip info card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.3 }}
            className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-5 space-y-4"
          >
            {/* Title */}
            <h1 className="text-lg font-bold text-foreground leading-snug">{clip.title}</h1>

            {/* Content */}
            {clip.content && (
              <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-wrap break-words">
                {clip.content}
              </p>
            )}

            {/* Meta info */}
            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-violet-50 dark:border-violet-800/20">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center">
                  <span className="text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                    {clip.user.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  Created by <strong className="text-foreground">{clip.user.name}</strong>
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {new Date(clip.createdAt).toLocaleDateString()}
              </span>
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400">
                <Clock className="w-3 h-3" />
                <span className="text-[10px] font-mono font-medium">
                  {formatTimestamp(clip.startTime)} &rarr; {formatTimestamp(clip.endTime)}
                </span>
              </div>
              {!isNativeVideo && (
                <a
                  href={`https://www.youtube.com/watch?v=${clip.video.youtubeId}&t=${Math.floor(clip.startTime)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  Watch on YouTube
                </a>
              )}
            </div>

            {/* Source video */}
            <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50">
              {clip.video.thumbnailUrl && (
                <img
                  src={clip.video.thumbnailUrl}
                  alt=""
                  loading="lazy"
                  className="w-20 h-[45px] rounded-md object-cover flex-shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Source video</p>
                <p className="text-sm font-medium text-foreground truncate">{clip.video.title}</p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}