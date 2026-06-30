'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Film, Copy, Check, Trash2, ExternalLink, Clock, X, Loader2 } from 'lucide-react'
import { apiFetch, formatTimestamp, timeAgo } from '@/lib/api'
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
  }
  user: {
    id: string
    name: string
  }
}

interface ClipsPanelProps {
  open: boolean
  onClose: () => void
  videoId?: string
  /** Called when user wants to create a new clip (from the panel) */
  onCreateNew: () => void
}

export function ClipsPanel({ open, onClose, videoId, onCreateNew }: ClipsPanelProps) {
  const [clips, setClips] = useState<ClipData[]>([])
  const [loading, setLoading] = useState(false)
  const [copiedToken, setCopiedToken] = useState<string | null>(null)
  const [deletingToken, setDeletingToken] = useState<string | null>(null)

  const loadClips = useCallback(async () => {
    try {
      setLoading(true)
      const url = videoId ? `/api/clips?videoId=${videoId}` : '/api/clips'
      const data = await apiFetch(url)
      setClips(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [videoId])

  useEffect(() => {
    if (open) loadClips()
  }, [open, loadClips])

  const handleCopyLink = async (token: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/clip/${token}`)
      setCopiedToken(token)
      setTimeout(() => setCopiedToken(null), 2000)
    } catch {}
  }

  const handleDelete = async (token: string) => {
    try {
      setDeletingToken(token)
      await apiFetch(`/api/clips/${token}`, { method: 'DELETE' })
      setClips(clips.filter((c) => c.token !== token))
    } catch (err) {
      console.error(err)
    } finally {
      setDeletingToken(null)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-white dark:bg-slate-900 border-l border-violet-100 dark:border-violet-800/30 shadow-2xl shadow-violet-500/10 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-violet-50 dark:border-violet-800/20 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm shadow-violet-500/25">
                  <Film className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">My Clips</h3>
                  <p className="text-[10px] text-muted-foreground">
                    {clips.length} clip{clips.length !== 1 ? 's' : ''}
                    {videoId ? ' from this video' : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Create new button */}
            <div className="px-4 pt-4 shrink-0">
              <button
                onClick={() => { onClose(); onCreateNew() }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-[scale,box-shadow,background-color] active:scale-[0.96]"
              >
                <Film className="w-3.5 h-3.5" />
                Create New Clip
              </button>
            </div>

            {/* Clips list */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
                </div>
              ) : clips.length === 0 ? (
                <div className="text-center py-12">
                  <Film className="w-8 h-8 text-violet-200 dark:text-violet-800 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No clips yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Create clips from annotations or define custom time ranges
                  </p>
                </div>
              ) : (
                clips.map((clip) => {
                  const duration = clip.endTime - clip.startTime
                  return (
                    <motion.div
                      key={clip.token}
                      layout
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="group rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-3 space-y-2 hover:border-violet-300 dark:hover:border-violet-600/50 transition-all"
                    >
                      {/* Thumbnail + info */}
                      <div className="flex gap-3">
                        {clip.video.thumbnailUrl && (
                          <a
                            href={`/clip/${clip.token}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="relative flex-shrink-0 w-24 h-[54px] rounded-md overflow-hidden"
                          >
                            <img
                              src={clip.video.thumbnailUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
                              <div className="w-6 h-6 rounded-full bg-white/90 flex items-center justify-center">
                                <div className="w-0 h-0 border-t-[5px] border-b-[5px] border-l-[8px] border-t-transparent border-b-transparent border-l-violet-600 ml-0.5" />
                              </div>
                            </div>
                            {/* Duration badge */}
                            <div className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/70 text-white text-[9px] font-mono">
                              {formatTimestamp(duration)}
                            </div>
                          </a>
                        )}
                        <div className="flex-1 min-w-0">
                          <a
                            href={`/clip/${clip.token}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-foreground hover:text-violet-600 dark:hover:text-violet-400 transition-colors line-clamp-1"
                          >
                            {clip.title}
                          </a>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-violet-600 dark:text-violet-400">
                              <Clock className="w-2.5 h-2.5" />
                              {formatTimestamp(clip.startTime)} &rarr; {formatTimestamp(clip.endTime)}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                            {clip.video.title}
                          </p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground">{timeAgo(clip.createdAt)}</span>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleCopyLink(clip.token)}
                            className="p-1 rounded-md text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                            title="Copy clip link"
                          >
                            {copiedToken === clip.token ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          <a
                            href={`/clip/${clip.token}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 rounded-md text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                            title="Open clip"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            onClick={() => handleDelete(clip.token)}
                            disabled={deletingToken === clip.token}
                            className="p-1 rounded-md text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors disabled:opacity-50"
                            title="Delete clip"
                          >
                            {deletingToken === clip.token ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )
                })
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}