'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { PlusCircle, Search, TrendingUp, Video, Sparkles } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { VideoCard } from '@/components/VideoCard'
import { useAppStore } from '@/lib/store'
import type { VideoData, AnnotationData } from '@/lib/types'

interface DashboardViewProps {
  userId: string
  onAddVideo: () => void
}

export function DashboardView({ userId, onAddVideo }: DashboardViewProps) {
  const [videos, setVideos] = useState<VideoData[]>([])
  const [recentAnnotations, setRecentAnnotations] = useState<AnnotationData[]>([])
  const [search, setSearch] = useState('')
  const [initialLoading, setInitialLoading] = useState(true)
  const { selectVideo, setView, refreshKey } = useAppStore()

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetch(`/api/videos?userId=${userId}`).then((r) => r.json()),
      fetch(`/api/annotations?userId=${userId}`).then((r) => r.json()),
    ]).then(([videosData, annotationsData]) => {
      if (!cancelled) {
        setVideos(videosData)
        setRecentAnnotations(annotationsData.slice(0, 5))
        setInitialLoading(false)
      }
    }).catch(() => {
      if (!cancelled) setInitialLoading(false)
    })
    return () => { cancelled = true }
  }, [userId, refreshKey])

  const loading = initialLoading

  const filteredVideos = videos.filter((v) =>
    v.title.toLowerCase().includes(search.toLowerCase())
  )

  const handleVideoClick = (video: VideoData) => {
    selectVideo(video)
    setView('annotate')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
          <p className="text-sm text-gray-400">Loading your videos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-bold text-gray-900 tracking-tight"
          >
            Dashboard
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="mt-1 text-gray-500"
          >
            Your annotated videos and recent activity
          </motion.p>
        </div>
        <Button
          onClick={onAddVideo}
          className="bg-violet-600 hover:bg-violet-700 text-white shadow-lg shadow-violet-200 transition-all hover:shadow-violet-300"
        >
          <PlusCircle className="h-4 w-4 mr-2" />
          Add Video
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="border-violet-100 bg-gradient-to-br from-violet-50 to-white">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-violet-100 flex items-center justify-center">
                <Video className="h-5 w-5 text-violet-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{videos.length}</p>
                <p className="text-xs text-gray-500">Total Videos</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <Card className="border-violet-100 bg-gradient-to-br from-purple-50 to-white">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-purple-100 flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {videos.reduce((sum, v) => sum + (v._count?.annotations ?? 0), 0)}
                </p>
                <p className="text-xs text-gray-500">Total Annotations</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-violet-100 bg-gradient-to-br from-indigo-50 to-white">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-indigo-100 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{recentAnnotations.length}</p>
                <p className="text-xs text-gray-500">Recent Notes</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Search + Grid */}
      {videos.length > 0 && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search videos..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 border-violet-200 focus:border-violet-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredVideos.map((video, i) => (
              <VideoCard
                key={video.id}
                video={video}
                onClick={() => handleVideoClick(video)}
                index={i}
              />
            ))}
          </div>

          {filteredVideos.length === 0 && search && (
            <div className="text-center py-12">
              <p className="text-gray-400">No videos matching &ldquo;{search}&rdquo;</p>
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {videos.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-20"
        >
          <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-violet-100 to-indigo-100 flex items-center justify-center mb-6">
            <Video className="h-10 w-10 text-violet-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-700">No videos yet</h3>
          <p className="mt-2 text-sm text-gray-400 max-w-sm text-center">
            Paste a YouTube URL to get started. Add timestamped annotations as you watch.
          </p>
          <Button
            onClick={onAddVideo}
            className="mt-6 bg-violet-600 hover:bg-violet-700 text-white"
          >
            <PlusCircle className="h-4 w-4 mr-2" />
            Add Your First Video
          </Button>
        </motion.div>
      )}

      {/* Recent Activity */}
      {recentAnnotations.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
          <div className="space-y-2">
            {recentAnnotations.map((a, i) => {
              const video = videos.find((v) => v.id === a.videoId)
              return (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.05 }}
                  className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 hover:bg-violet-50/50 transition-colors cursor-pointer"
                  onClick={() => {
                    if (video) {
                      selectVideo(video)
                      setView('annotate')
                    }
                  }}
                >
                  <div className="h-8 w-8 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
                    <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-700 truncate">{a.note}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {video?.title || 'Unknown video'}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-violet-500 bg-violet-50 px-2 py-0.5 rounded">
                    {Math.floor(a.timestamp / 60)}:{Math.floor(a.timestamp % 60).toString().padStart(2, '0')}
                  </span>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}