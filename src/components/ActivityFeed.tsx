'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  MessageSquare,
  MessageCircle,
  Share2,
  Folder,
  Users,
  Loader2,
} from 'lucide-react'
import { useT } from '@/i18n'
import { apiFetch, timeAgo } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { ActivityItem } from '@/store/useAppStore'

interface ActivityFeedProps {
  videoId?: string
}

// Deterministic pastel color from a string (name)
function nameToColor(name: string): string {
  const palette = [
    'bg-violet-200 dark:bg-violet-800 text-violet-700 dark:text-violet-200',
    'bg-rose-200 dark:bg-rose-800 text-rose-700 dark:text-rose-200',
    'bg-amber-200 dark:bg-amber-800 text-amber-700 dark:text-amber-200',
    'bg-emerald-200 dark:bg-emerald-800 text-emerald-700 dark:text-emerald-200',
    'bg-sky-200 dark:bg-sky-800 text-sky-700 dark:text-sky-200',
    'bg-fuchsia-200 dark:bg-fuchsia-800 text-fuchsia-700 dark:text-fuchsia-200',
    'bg-teal-200 dark:bg-teal-800 text-teal-700 dark:text-teal-200',
    'bg-orange-200 dark:bg-orange-800 text-orange-700 dark:text-orange-200',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return palette[Math.abs(hash) % palette.length]
}

function activityIcon(type: string) {
  const cls = 'w-4 h-4 text-violet-500'
  switch (type) {
    case 'addedAnnotation':
      return <MessageSquare className={cls} />
    case 'addedComment':
      return <MessageCircle className={cls} />
    case 'sharedVideo':
      return <Share2 className={cls} />
    case 'createdFolder':
      return <Folder className={cls} />
    case 'joinedWorkspace':
      return <Users className={cls} />
    default:
      return <MessageSquare className={cls} />
  }
}

const containerVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.05 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 500, damping: 30 } },
}

export function ActivityFeed({ videoId }: ActivityFeedProps) {
  const { t } = useT()
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function fetch() {
      try {
        setLoading(true)
        const params = videoId ? `?videoId=${videoId}` : ''
        const data: ActivityItem[] = await apiFetch(`/api/activity${params}`)
        if (!cancelled) setActivities(data)
      } catch (err) {
        console.error('Failed to fetch activity:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetch()
    return () => {
      cancelled = true
    }
  }, [videoId])

  return (
    <div className="flex flex-col">
      <div className="max-h-96 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 text-violet-500 animate-spin" />
          </div>
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <MessageSquare className="w-8 h-8 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">
              {t('activity.noActivity')}
            </p>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="divide-y divide-border/40"
          >
            {activities.map((activity) => (
              <motion.div
                key={activity.id}
                variants={itemVariants}
                className="flex items-start gap-3 px-3 py-3"
              >
                {/* Avatar */}
                <div
                  className={cn(
                    'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold',
                    nameToColor(activity.user?.name || '?')
                  )}
                >
                  {(activity.user?.name || '?').charAt(0).toUpperCase()}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground leading-snug">
                    <span className="font-medium">
                      {activity.user?.name || 'Someone'}
                    </span>{' '}
                    <span className="text-muted-foreground">
                      {t(`activity.${activity.type}`)}
                    </span>
                    {activity.video && (
                      <span className="font-medium text-violet-600 dark:text-violet-400 ml-1">
                        {activity.video.title}
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-muted-foreground/70 mt-0.5">
                    {timeAgo(activity.createdAt)}
                  </p>
                </div>

                {/* Icon */}
                <div className="flex-shrink-0 mt-0.5 w-7 h-7 rounded-full bg-muted/50 flex items-center justify-center">
                  {activityIcon(activity.type)}
                </div>

                {/* Optional thumbnail for video-related activities */}
                {activity.video?.thumbnailUrl && (
                  <div className="flex-shrink-0 mt-0.5 w-10 h-7 rounded overflow-hidden bg-muted">
                    <img
                      src={activity.video.thumbnailUrl}
                      alt={activity.video.title}
                      className="w-full h-full object-cover outline outline-1 outline-black/10 dark:outline-white/10"
                    />
                  </div>
                )}
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  )
}