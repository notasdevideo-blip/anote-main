'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { MessageSquare, Video, Clock } from 'lucide-react'
import { useAppStore, type Annotation } from '@/store/useAppStore'
import { apiFetch, timeAgo } from '@/lib/api'
import { ProfileHeader } from '@/components/ProfileHeader'
import { TimestampBadge } from '@/components/TimestampBadge'
import { useT, getLocale } from '@/i18n'

export function ProfileView() {
  const { t } = useT()
  const { userId, user, setUser, setView, setCurrentVideo } = useAppStore()
  const [allAnnotations, setAllAnnotations] = useState<Annotation[]>([])
  const [loading, setLoading] = useState(true)

  const fetchProfile = useCallback(async () => {
    if (!userId) return
    try {
      setLoading(true)
      const [profileData, videosData] = await Promise.all([
        apiFetch('/api/profile'),
        apiFetch('/api/videos'),
      ])
      setUser(profileData)

      const annotations = videosData.flatMap(
        (v: { id: string; title: string; youtubeId: string; annotations?: Annotation[] }) =>
          (v.annotations || []).map((a) => ({ ...a, video: { id: v.id, title: v.title, youtubeId: v.youtubeId } }))
      )
      setAllAnnotations(annotations)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [userId, setUser])

  useEffect(() => { fetchProfile() }, [fetchProfile])

  const handleEditProfile = async (data: { name: string; bio: string }) => {
    if (!userId) return
    try {
      const updated = await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(data),
      })
      setUser(updated)
    } catch (err) {
      console.error(err)
    }
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-violet-300 border-t-violet-600 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <ProfileHeader user={user} onEdit={handleEditProfile} />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t('profile.videos'), value: user._count.videos, icon: <Video className="w-4 h-4" /> },
          { label: t('profile.annotations'), value: user._count.annotations, icon: <MessageSquare className="w-4 h-4" /> },
          { label: t('profile.memberSince'), value: new Date(user.createdAt).toLocaleDateString(getLocale() === 'pt' ? 'pt-PT' : 'en-US', { month: 'short', year: 'numeric' }), icon: <Clock className="w-4 h-4" /> },
          { label: t('profile.lastActive'), value: timeAgo(user.updatedAt), icon: <Clock className="w-4 h-4" /> },
        ].map((stat) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-violet-100 dark:border-violet-800/20 bg-white/60 dark:bg-slate-950/40 backdrop-blur-sm p-4 text-center"
          >
            <div className="flex items-center justify-center gap-1.5 text-violet-500 mb-1">
              {stat.icon}
            </div>
            <p className="text-lg font-bold text-foreground">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* All annotations */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <MessageSquare className="w-4 h-4 text-violet-500" />
          <h2 className="text-sm font-semibold text-foreground">{t('profile.allAnnotations')}</h2>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse rounded-xl border border-violet-100 dark:border-violet-800/20 p-4">
                <div className="h-4 bg-muted rounded-lg w-16 mb-2" />
                <div className="h-3 bg-muted rounded-lg w-full" />
              </div>
            ))}
          </div>
        ) : allAnnotations.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-12"
          >
            <MessageSquare className="w-8 h-8 text-violet-300 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t('profile.noAnnotationsYet')}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {t('profile.noAnnotationsDesc')}
            </p>
          </motion.div>
        ) : (
          <div className="space-y-3">
            {allAnnotations.map((annotation) => (
              <motion.div
                key={annotation.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="group p-4 rounded-xl border border-violet-100 dark:border-violet-800/20 bg-white/60 dark:bg-slate-950/40 backdrop-blur-sm hover:border-violet-200 dark:hover:border-violet-700/30 transition-all cursor-pointer"
                onClick={() => {
                  if (annotation.video) {
                    useAppStore.getState().setCurrentVideo({
                      id: annotation.video.id,
                      youtubeUrl: '',
                      youtubeId: annotation.video.youtubeId,
                      title: annotation.video.title,
                      thumbnailUrl: '',
                      filePath: '',
                      fileSize: 0,
                      folderId: null,
                      userId: userId || '',
                      createdAt: '',
                      updatedAt: '',
                      _count: { annotations: 0 },
                    })
                    setView('annotate')
                  }
                }}
              >
                <div className="flex items-start gap-3">
                  <TimestampBadge seconds={annotation.timestamp} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground/90 leading-relaxed line-clamp-2">
                      {annotation.content}
                    </p>
                    {annotation.video && (
                      <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1.5">
                        <Video className="w-3 h-3" />
                        {annotation.video.title}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">{timeAgo(annotation.createdAt)}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}