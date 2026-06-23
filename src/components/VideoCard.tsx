'use client'

import { motion } from 'framer-motion'
import { MessageSquare, Trash2 } from 'lucide-react'
import { timeAgo } from '@/lib/api'
import type { VideoWithCounts } from '@/store/useAppStore'

interface VideoCardProps {
  video: VideoWithCounts
  onClick: () => void
  onDelete?: () => void
  index?: number
}

export function VideoCard({ video, onClick, onDelete, index = 0 }: VideoCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
      whileHover={{ y: -4 }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-violet-950/20 backdrop-blur-sm cursor-pointer transition-shadow duration-300 hover:shadow-xl hover:shadow-violet-500/10"
      onClick={onClick}
    >
      <div className="relative aspect-video overflow-hidden bg-muted">
        {video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-100 to-purple-100 dark:from-violet-900/30 dark:to-purple-900/30">
            <svg className="w-12 h-12 text-violet-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
            </svg>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDelete()
            }}
            className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/50 text-white/80 hover:text-white hover:bg-black/70 transition-colors opacity-0 group-hover:opacity-100"
            aria-label="Delete video"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      <div className="flex flex-col flex-1 p-4 gap-2">
        <h3 className="text-sm font-semibold text-foreground leading-snug line-clamp-2">
          {video.title}
        </h3>
        <div className="mt-auto flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <MessageSquare className="w-3.5 h-3.5" />
            {video._count.annotations} annotation{video._count.annotations !== 1 ? 's' : ''}
          </span>
          <span className="text-xs text-muted-foreground">{timeAgo(video.updatedAt)}</span>
        </div>
      </div>
    </motion.div>
  )
}