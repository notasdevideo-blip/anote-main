'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Search, PlayCircle, TrendingUp, Sparkles, Users, Eye, Pencil, ExternalLink, FileText, X, Loader2 } from 'lucide-react'
import { useAppStore, type VideoWithCounts } from '@/store/useAppStore'
import { apiFetch, formatTimestamp, timeAgo } from '@/lib/api'
import { VideoCard } from '@/components/VideoCard'
import { PlaylistManager } from '@/components/PlaylistManager'
import { TimestampBadge } from '@/components/TimestampBadge'
import { TagBadge } from '@/components/TagBadge'
import { cn } from '@/lib/utils'

/* ─── Highlight matching text ─── */
function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = text.split(regex)
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="bg-amber-200/80 dark:bg-amber-500/30 text-inherit rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  )
}

/* ─── Types ─── */
interface SharedVideoItem {
  id: string
  token: string
  videoId: string
  ownerId: string
  sharedWithEmail: string
  permission: 'view' | 'edit'
  isActive: boolean
  createdAt: string
  video: {
    id: string
    youtubeUrl: string
    youtubeId: string
    title: string
    thumbnailUrl: string
    _count: { annotations: number }
    user: { id: string; name: string }
  }
  owner: { id: string; name: string; email: string }
}

interface SearchVideo {
  id: string
  youtubeUrl: string
  youtubeId: string
  title: string
  thumbnailUrl: string
  _count: { annotations: number }
}

interface SearchAnnotation {
  id: string
  content: string
  category: string
  timestamp: number
  createdAt: string
  video: { id: string; title: string; youtubeId: string; thumbnailUrl: string }
}

/* ─── Dashboard ─── */
export function Dashboard() {
  const { videos, setVideos, setView, setCurrentVideo, setCurrentAnnotations, userId } = useAppStore()
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<{ videos: SearchVideo[]; annotations: SearchAnnotation[] } | null>(null)
  const [searchLoading, setSearchLoading] = useState(false)
  const [sharedVideos, setSharedVideos] = useState<SharedVideoItem[]>([])
  const [sharedLoading, setSharedLoading] = useState(true)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isSearching = search.trim().length >= 2

  const fetchVideos = useCallback(async () => {
    if (!userId) return
    try {
      setLoading(true)
      const data = await apiFetch('/api/videos')
      setVideos(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [userId, setVideos])

  const fetchShared = useCallback(async () => {
    if (!userId) return
    try {
      setSharedLoading(true)
      const data = await apiFetch('/api/shared')
      setSharedVideos(data)
    } catch (err) {
      console.error(err)
    } finally {
      setSharedLoading(false)
    }
  }, [userId])

  useEffect(() => {
    fetchVideos()
    fetchShared()
  }, [fetchVideos, fetchShared])

  /* Debounced search */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!isSearching) {
      setSearchResults(null)
      setSearchLoading(false)
      return
    }

    setSearchLoading(true)
    debounceRef.current = setTimeout(async () => {
      try {
        const data = await apiFetch(`/api/search?q=${encodeURIComponent(search.trim())}`)
        setSearchResults(data)
      } catch {
        setSearchResults(null)
      } finally {
        setSearchLoading(false)
      }
    }, 300)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [search])

  const recentAnnotations = videos
    .flatMap((v) => (v.annotations || []).map((a) => ({ ...a, videoTitle: v.title, youtubeId: v.youtubeId })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this video and all its annotations?')) return
    try {
      await apiFetch(`/api/videos/${id}`, { method: 'DELETE' })
      setVideos(videos.filter((v) => v.id !== id))
    } catch (err) {
      console.error(err)
    }
  }

  const openVideo = (video: VideoWithCounts) => {
    setCurrentVideo(video)
    setView('annotate')
  }

  const openAnnotation = async (annotation: SearchAnnotation) => {
    try {
      const video = await apiFetch(`/api/videos/${annotation.video.id}`)
      const annotations = await apiFetch(`/api/videos/${annotation.video.id}/annotations`)

      const videoObj: VideoWithCounts = {
        id: video.id,
        youtubeUrl: video.youtubeUrl,
        youtubeId: video.youtubeId,
        title: video.title,
        thumbnailUrl: video.thumbnailUrl,
        userId: video.userId || '',
        createdAt: video.createdAt,
        updatedAt: video.updatedAt || video.createdAt,
        _count: { annotations: annotations.length },
      }

      useAppStore.getState().setCurrentVideo(videoObj)
      useAppStore.getState().setCurrentAnnotations(annotations)
      setView('annotate')
    } catch (err) {
      console.error('Failed to open annotation:', err)
    }
  }

  const openSharedVideo = async (share: SharedVideoItem) => {
    if (!userId) return
    try {
      const data = await apiFetch(`/api/shares/${share.token}`)
      const { video, share: shareInfo } = data

      const videoObj: VideoWithCounts = {
        id: video.id,
        youtubeUrl: video.youtubeUrl,
        youtubeId: video.youtubeId,
        title: video.title,
        thumbnailUrl: video.thumbnailUrl,
        userId: video.userId || '',
        createdAt: video.createdAt,
        updatedAt: video.createdAt,
        _count: { annotations: video.annotations?.length || 0 },
      }

      useAppStore.getState().setCurrentVideo(videoObj)
      useAppStore.getState().setCurrentAnnotations(video.annotations || [])
      useAppStore.getState().setSharedVideoPermission(shareInfo.effectivePermission)
      setView('annotate')
    } catch (err) {
      console.error('Failed to open shared video:', err)
    }
  }

  const clearSearch = () => {
    setSearch('')
    setSearchResults(null)
  }

  const totalResults = searchResults
    ? searchResults.videos.length + searchResults.annotations.length
    : 0

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Your Library
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {videos.length} video{videos.length !== 1 ? 's' : ''} annotated and counting
          </p>
        </div>
        <button
          onClick={() => {
            setCurrentVideo(null)
            setView('annotate')
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-all duration-200 active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          New Annotation
        </button>
      </div>

      {/* Search bar */}
      <div className="relative group">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          placeholder="Search videos and annotations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={cn(
            'w-full pl-10 pr-4 py-2.5 rounded-xl border bg-white/80 dark:bg-slate-950/50 text-sm backdrop-blur-sm transition-all',
            isSearching
              ? 'border-violet-400 dark:border-violet-500 ring-2 ring-violet-500/20'
              : 'border-violet-100 dark:border-violet-800/30 focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 dark:focus:border-violet-500'
          )}
        />
        {search && (
          <button
            onClick={clearSearch}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ═══ SEARCH RESULTS MODE ═══ */}
      {isSearching && (
        <AnimatePresence mode="wait">
          {searchLoading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center justify-center gap-2 py-12"
            >
              <Loader2 className="w-5 h-5 text-violet-500 animate-spin" />
              <span className="text-sm text-muted-foreground">Searching...</span>
            </motion.div>
          ) : searchResults && totalResults === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-16 text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
                <Search className="w-8 h-8 text-violet-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">No results found</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                No videos or annotations match &quot;<span className="font-medium text-foreground">{search.trim()}</span>&quot;
              </p>
            </motion.div>
          ) : searchResults ? (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-8"
            >
              {/* Summary line */}
              <p className="text-xs text-muted-foreground">
                {totalResults} result{totalResults !== 1 ? 's' : ''} for &quot;<span className="font-medium text-foreground">{search.trim()}</span>&quot;
              </p>

              {/* Matching videos */}
              {searchResults.videos.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="w-4 h-4 text-violet-500" />
                    <h2 className="text-sm font-semibold text-foreground">
                      Matching Videos
                    </h2>
                    <span className="text-xs text-muted-foreground">({searchResults.videos.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {searchResults.videos.map((sv) => {
                      const fullVideo = videos.find((v) => v.id === sv.id)
                      return fullVideo ? (
                        <VideoCard
                          key={sv.id}
                          video={fullVideo}
                          index={0}
                          onClick={() => openVideo(fullVideo)}
                          onDelete={() => handleDelete(fullVideo.id)}
                        />
                      ) : (
                        /* Fallback card for search results not in local state */
                        <motion.div
                          key={sv.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="group rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200 cursor-pointer"
                          onClick={() => openAnnotation({ id: '', content: '', category: 'note', timestamp: 0, createdAt: '', video: sv })}
                        >
                          <div className="relative aspect-video bg-muted overflow-hidden">
                            {sv.thumbnailUrl ? (
                              <img src={sv.thumbnailUrl} alt={sv.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><PlayCircle className="w-10 h-10 text-violet-300" /></div>
                            )}
                          </div>
                          <div className="p-4">
                            <h3 className="text-sm font-medium text-foreground leading-snug line-clamp-2 mb-2">
                              <HighlightText text={sv.title} query={search.trim()} />
                            </h3>
                            <span className="text-[10px] text-muted-foreground">{sv._count.annotations} notes</span>
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Matching annotations */}
              {searchResults.annotations.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <FileText className="w-4 h-4 text-violet-500" />
                    <h2 className="text-sm font-semibold text-foreground">
                      Matching Annotations
                    </h2>
                    <span className="text-xs text-muted-foreground">({searchResults.annotations.length})</span>
                  </div>
                  <div className="space-y-2">
                    <AnimatePresence>
                      {searchResults.annotations.map((a, i) => (
                        <motion.div
                          key={a.id}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                          onClick={() => openAnnotation(a)}
                          className="flex items-start gap-3 px-4 py-3 rounded-xl bg-white/60 dark:bg-slate-950/40 border border-violet-50 dark:border-violet-800/10 hover:border-violet-200 dark:hover:border-violet-700/40 hover:shadow-sm hover:shadow-violet-500/5 cursor-pointer transition-all group/ann"
                        >
                          {/* Thumbnail */}
                          <div className="w-16 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-muted">
                            {a.video.thumbnailUrl ? (
                              <img src={a.video.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><PlayCircle className="w-4 h-4 text-violet-300" /></div>
                            )}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground/90 leading-relaxed line-clamp-2">
                              <HighlightText text={a.content} query={search.trim()} />
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <TimestampBadge seconds={a.timestamp} />
                              <TagBadge categoryId={a.category || 'note'} compact />
                              <span className="text-[11px] text-muted-foreground truncate">
                                <HighlightText text={a.video.title} query={search.trim()} />
                              </span>
                            </div>
                          </div>

                          {/* Time ago */}
                          <span className="text-[10px] text-muted-foreground/60 flex-shrink-0 mt-0.5">
                            {timeAgo(a.createdAt)}
                          </span>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      )}

      {/* ═══ DEFAULT MODE (no active search) ═══ */}
      {!isSearching && (
        <>
          {/* Shared with me section */}
          {!sharedLoading && sharedVideos.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Users className="w-4 h-4 text-violet-500" />
                <h2 className="text-sm font-semibold text-foreground">Shared with Me</h2>
                <span className="text-xs text-muted-foreground">({sharedVideos.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                  {sharedVideos.map((share, i) => (
                    <motion.div
                      key={share.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="group rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200 cursor-pointer"
                      onClick={() => openSharedVideo(share)}
                    >
                      <div className="relative aspect-video bg-muted overflow-hidden">
                        {share.video.thumbnailUrl ? (
                          <img
                            src={share.video.thumbnailUrl}
                            alt={share.video.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <PlayCircle className="w-10 h-10 text-violet-300" />
                          </div>
                        )}
                        <div className={cn(
                          'absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg text-[10px] font-medium px-2 py-1 border backdrop-blur-sm',
                          share.permission === 'edit'
                            ? 'bg-emerald-100/90 text-emerald-700 border-emerald-300/50'
                            : 'bg-blue-100/90 text-blue-700 border-blue-300/50'
                        )}>
                          {share.permission === 'edit' ? <Pencil className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                          {share.permission === 'edit' ? 'Edit' : 'View'}
                        </div>
                        <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="w-7 h-7 rounded-lg bg-white/90 dark:bg-slate-900/90 flex items-center justify-center shadow-md">
                            <ExternalLink className="w-3.5 h-3.5 text-violet-600" />
                          </div>
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-medium text-foreground leading-snug line-clamp-2 mb-2">
                          {share.video.title}
                        </h3>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center">
                              <span className="text-[8px] font-bold text-violet-700 dark:text-violet-300">
                                {share.owner.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                              {share.owner.name}
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {share.video._count.annotations} notes
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Playlists section */}
          <PlaylistManager videos={videos} openVideo={openVideo} />

          {/* Recent activity */}
          {recentAnnotations.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-violet-500" />
                <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
              </div>
              <div className="space-y-2">
                <AnimatePresence>
                  {recentAnnotations.map((a) => (
                    <motion.div
                      key={a.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white/60 dark:bg-slate-950/40 border border-violet-50 dark:border-violet-800/10"
                    >
                      <TimestampBadge seconds={a.timestamp} />
                      <TagBadge categoryId={a.category || 'note'} compact />
                      <p className="text-sm text-foreground/80 truncate flex-1">{a.content}</p>
                      <span className="text-xs text-muted-foreground flex-shrink-0">{timeAgo(a.createdAt)}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Video grid */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-violet-500" />
              <h2 className="text-sm font-semibold text-foreground">All Videos</h2>
              <span className="text-xs text-muted-foreground">({videos.length})</span>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="animate-pulse rounded-2xl border border-violet-100 dark:border-violet-800/20 overflow-hidden">
                    <div className="aspect-video bg-muted" />
                    <div className="p-4 space-y-2">
                      <div className="h-4 bg-muted rounded-lg w-3/4" />
                      <div className="h-3 bg-muted rounded-lg w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : videos.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center py-16 text-center"
              >
                <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
                  <PlayCircle className="w-8 h-8 text-violet-400" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">No videos yet</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                  Paste a YouTube URL to start annotating videos with timestamped notes
                </p>
                <button
                  onClick={() => {
                    setCurrentVideo(null)
                    setView('annotate')
                  }}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
                >
                  <Plus className="w-4 h-4" /> Add your first video
                </button>
              </motion.div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                  {videos.map((video, i) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      index={i}
                      onClick={() => openVideo(video)}
                      onDelete={() => handleDelete(video.id)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}