'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { User, Mail, Pencil, Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { UserProfile } from '@/store/useAppStore'
import { useT } from '@/i18n'

interface ProfileHeaderProps {
  user: UserProfile
  onEdit?: (data: { name: string; bio: string }) => void
  className?: string
}

export function ProfileHeader({ user, onEdit, className }: ProfileHeaderProps) {
  const { t } = useT()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.name)
  const [bio, setBio] = useState(user.bio)

  const handleSave = () => {
    if (name.trim()) {
      onEdit?.({ name: name.trim(), bio: bio.trim() })
      setEditing(false)
    }
  }

  const handleCancel = () => {
    setName(user.name)
    setBio(user.bio)
    setEditing(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-violet-100 dark:border-violet-800/30',
        'bg-gradient-to-br from-violet-50 via-white to-purple-50 dark:from-violet-950/40 dark:via-violet-950/20 dark:to-purple-950/40',
        'backdrop-blur-sm',
        className
      )}
    >
      <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-violet-200/30 to-transparent dark:from-violet-700/10 rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-gradient-to-tr from-purple-200/20 to-transparent dark:from-purple-700/10 rounded-full translate-y-1/2 -translate-x-1/2" />

      <div className="relative p-6 md:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 md:gap-6">
          <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-violet-500/25 flex items-center justify-center flex-shrink-0">
            {user.avatar ? (
              <img src={user.avatar} alt={user.name} loading="lazy" className="w-full h-full rounded-2xl object-cover" />
            ) : (
              <User className="w-10 h-10 md:w-12 md:h-12 text-white" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            {editing ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-lg font-semibold rounded-xl border border-violet-200 dark:border-violet-700 bg-white dark:bg-violet-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  placeholder={t('profile.yourName')}
                  autoFocus
                />
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-violet-200 dark:border-violet-700 bg-white dark:bg-violet-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
                  rows={2}
                  placeholder={t('profile.shortBio')}
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors"
                  >
                    <Check className="w-4 h-4" /> {t('common.save')}
                  </button>
                  <button
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                  >
                    <X className="w-4 h-4" /> {t('common.cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h2 className="text-xl md:text-2xl font-bold text-foreground">{user.name}</h2>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </p>
                {user.bio && (
                  <p className="text-sm text-foreground/70 mt-2 leading-relaxed">{user.bio}</p>
                )}
                <div className="flex items-center gap-4 mt-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
                    {user._count.videos} {user._count.videos !== 1 ? t('common.videos') : t('common.video')}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                    {user._count.annotations} {user._count.annotations !== 1 ? t('common.annotations') : t('common.annotation')}
                  </span>
                </div>
              </>
            )}
          </div>
          {!editing && onEdit && (
            <button
              onClick={() => setEditing(true)}
              className="p-2 rounded-xl text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors flex-shrink-0"
              aria-label={t('profile.editProfile')}
            >
              <Pencil className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}