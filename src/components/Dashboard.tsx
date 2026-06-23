'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Search, PlayCircle, TrendingUp, Sparkles } from 'lucide-react'
import { useAppStore, type VideoWithCounts, type Annotation } from '@/store/useAppStore'
import { apiFetch, formatTimestamp, timeAgo } from '@/lib/api'
import { VideoCard } from '@/components/VideoCard'
import { TimestampBadge } from '@/components/TimestampBadge'
import { TagBadge } from '@/components/TagBadge'

export function Dashboard() {
  const { videos, setVideos, setView, setCurrentVideo, userId } = useAppStore()
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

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

  useEffect(() => { fetchVideos() }, [fetchVideos])

  const filtered = search
    ? videos.filter((v) => v.title.toLowerCase().includes(search.toLowerCase()))
    : videos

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

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search your videos..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent backdrop-blur-sm transition-all"
        />
      </div>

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
          <h2 className="text-sm font-semibold text-foreground">
            {search ? 'Search Results' : 'All Videos'}
          </h2>
          {!search && <span className="text-xs text-muted-foreground">({videos.length})</span>}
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
        ) : filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center py-16 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
              <PlayCircle className="w-8 h-8 text-violet-400" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">
              {search ? 'No videos found' : 'No videos yet'}
            </h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-xs">
              {search
                ? 'Try a different search term'
                : 'Paste a YouTube URL to start annotating videos with timestamped notes'}
            </p>
            {!search && (
              <button
                onClick={() => {
                  setCurrentVideo(null)
                  setView('annotate')
                }}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
              >
                <Plus className="w-4 h-4" /> Add your first video
              </button>
            )}
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {filtered.map((video, i) => (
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
    </div>
  )
}