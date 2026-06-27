'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Trash2, Folder2 } from 'lucide-react'
import { type VideoWithCounts } from '@/store/useAppStore'
import { timeAgo } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'

const FOLDER_COLORS: Record<string, string> = {
  violet: '#8b5cf6',
  blue: '#3b82f6',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  cyan: '#06b6d4',
  orange: '#f97316',
  pink: '#ec4899',
}

export function getFolderColor(color: string) {
  return FOLDER_COLORS[color] || FOLDER_COLORS.violet
}

interface VideoCardProps {
  video: VideoWithCounts
  index: number
  onClick: () => void
  onDelete: () => void
  onMoveToFolder?: (videoId: string, folderId: string | null) => void
  folders?: { id: string; name: string; color: string }[]
}

export function VideoCard({ video, index, onClick, onDelete, onMoveToFolder, folders }: VideoCardProps) {
  const { t } = useT()
  const [showFolderMenu, setShowFolderMenu] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="group rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200 cursor-pointer"
      onClick={onClick}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-muted overflow-hidden">
        {video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center">
              <span className="text-lg font-bold text-violet-700 dark:text-violet-300">
                {video.title.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        )}
        {/* Delete button */}
        <button
          onClick={(e) => { e.stopPropagation(); onDelete() }}
          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity w-7 h-7 rounded-lg bg-red-500/90 hover:bg-red-600 text-white flex items-center justify-center shadow-md"
          aria-label={t('common.delete')}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
        {/* Move to folder button */}
        {onMoveToFolder && folders && folders.length > 0 && (
          <div className="relative">
            <button
              onClick={(e) => { e.stopPropagation(); setShowFolderMenu(!showFolderMenu) }}
              className="absolute top-2 right-11 opacity-0 group-hover:opacity-100 transition-opacity w-7 h-7 rounded-lg bg-white/90 dark:bg-slate-900/90 hover:bg-violet-100 dark:hover:bg-violet-900/50 text-violet-600 dark:text-violet-300 flex items-center justify-center shadow-md"
              aria-label={t('dashboard.moveToFolder')}
            >
              <Folder2 className="w-3.5 h-3.5" />
            </button>
            {showFolderMenu && (
              <div
                className="absolute top-10 right-11 z-50 w-44 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-lg overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => { onMoveToFolder(video.id, null); setShowFolderMenu(false) }}
                  className={cn(
                    'w-full text-left px-3 py-2 text-xs transition-colors',
                    !video.folderId
                      ? 'text-violet-700 dark:text-violet-300 font-medium bg-violet-50 dark:bg-violet-900/20'
                      : 'text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30'
                  )}
                >
                  {t('dashboard.uncategorized')}
                </button>
                {folders.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => { onMoveToFolder(video.id, f.id); setShowFolderMenu(false) }}
                    className={cn(
                      'w-full text-left px-3 py-2 text-xs transition-colors flex items-center gap-1.5',
                      video.folderId === f.id
                        ? 'text-violet-700 dark:text-violet-300 font-medium bg-violet-50 dark:bg-violet-900/20'
                        : 'text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30'
                    )}
                  >
                    <span className="inline-block w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: getFolderColor(f.color) }} />
                    {f.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Card body */}
      <div className="p-4">
        <h3 className="text-sm font-medium text-foreground leading-snug line-clamp-2 mb-2">
          {video.title}
        </h3>
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">
            {timeAgo(video.createdAt)}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {video._count.annotations} {video._count.annotations !== 1 ? t('common.annotations') : t('common.annotation')}
          </span>
        </div>
      </div>
    </motion.div>
  )
}