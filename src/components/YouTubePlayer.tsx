'use client'

import { useRef, useEffect, useCallback } from 'react'
import { cn } from '@/lib/utils'

interface YouTubePlayerProps {
  youtubeId: string
  onTimeUpdate?: (currentTime: number) => void
  onDurationChange?: (duration: number) => void
  onPlayStateChange?: (playing: boolean) => void
  className?: string
}

export function YouTubePlayer({ youtubeId, onTimeUpdate, onDurationChange, onPlayStateChange, className }: YouTubePlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
  }, [])

  const startPolling = useCallback(() => {
    if (pollIntervalRef.current) return
    pollIntervalRef.current = setInterval(() => {
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          '{"event":"command","func":"getCurrentTime","args":[]}',
          '*'
        )
      }
    }, 200)
  }, [])

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.data) return
      if (event.data.event === 'onStateChange') {
        const isPlaying = event.data.info === 1
        if (isPlaying) {
          startPolling()
        } else {
          stopPolling()
        }
        onPlayStateChange?.(isPlaying)
      }
      if (event.data.event === 'infoDelivery') {
        if (typeof event.data.info?.currentTime === 'number') {
          onTimeUpdate?.(event.data.info.currentTime)
        }
        if (typeof event.data.info?.duration === 'number' && event.data.info.duration > 0) {
          onDurationChange?.(event.data.info.duration)
        }
      }
    }

    window.addEventListener('message', handleMessage)
    return () => {
      window.removeEventListener('message', handleMessage)
      stopPolling()
    }
  }, [onTimeUpdate, onDurationChange, startPolling, stopPolling])

  return (
    <div className={cn('relative w-full overflow-hidden rounded-xl bg-black shadow-2xl', className)}>
      <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
        <iframe
          ref={iframeRef}
          src={`https://www.youtube.com/embed/${youtubeId}?enablejsapi=1&origin=${typeof window !== 'undefined' ? window.location.origin : ''}`}
          className="absolute inset-0 w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          title="YouTube video player"
        />
      </div>
    </div>
  )
}