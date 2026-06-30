'use client'

import { useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Heart, Share2, MessageSquare, CheckCheck } from 'lucide-react'
import { useAppStore, type AppNotification } from '@/store/useAppStore'
import { useT } from '@/i18n'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function timeAgo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = now - then
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString()
}

function notificationIcon(type: string) {
  switch (type) {
    case 'mention':
      return <Bell className="w-4 h-4 text-violet-500" />
    case 'reaction':
      return <Heart className="w-4 h-4 text-rose-500" />
    case 'shared':
      return <Share2 className="w-4 h-4 text-emerald-500" />
    case 'comment':
      return <MessageSquare className="w-4 h-4 text-sky-500" />
    default:
      return <Bell className="w-4 h-4 text-muted-foreground" />
  }
}

// ---------------------------------------------------------------------------
// NotificationBell – small bell icon with unread count badge
// ---------------------------------------------------------------------------

export function NotificationBell() {
  const { t } = useT()
  const showNotifications = useAppStore((s) => s.showNotifications)
  const setShowNotifications = useAppStore((s) => s.setShowNotifications)
  const unreadCount = useAppStore((s) => s.unreadCount)

  return (
    <button
      onClick={() => setShowNotifications(!showNotifications)}
      className="relative p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors"
      aria-label={t('dashboard.notifications')}
    >
      <Bell className="w-5 h-5" />
      <AnimatePresence>
        {unreadCount > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 flex items-center justify-center px-1 text-[10px] font-bold text-white bg-violet-600 rounded-full leading-none"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}

// ---------------------------------------------------------------------------
// NotificationPanel – dropdown panel
// ---------------------------------------------------------------------------

export function NotificationPanel() {
  const { t } = useT()
  const {
    showNotifications,
    setShowNotifications,
    notifications,
    setNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    unreadCount,
    setUnreadCount,
  } = useAppStore()

  const panelRef = useRef<HTMLDivElement>(null)
  const fetchingRef = useRef(false)

  // Fetch notifications when panel opens
  useEffect(() => {
    if (!showNotifications || fetchingRef.current) return
    fetchingRef.current = true
    apiFetch('/api/notifications')
      .then((data: { notifications: AppNotification[]; unreadCount: number }) => {
        setNotifications(data.notifications)
        setUnreadCount(data.unreadCount)
      })
      .catch((err) => console.error(err))
      .finally(() => {
        fetchingRef.current = false
      })
  }, [showNotifications, setNotifications, setUnreadCount])

  // Close on click outside
  useEffect(() => {
    if (!showNotifications) return
    function handleMouseDown(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setShowNotifications(false)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [showNotifications, setShowNotifications])

  const handleMarkAllRead = useCallback(async () => {
    try {
      await apiFetch('/api/notifications', { method: 'PUT' })
      markAllNotificationsRead()
    } catch (err) {
      console.error('Failed to mark all read:', err)
    }
  }, [markAllNotificationsRead])

  const handleNotificationClick = useCallback(
    (notification: AppNotification) => {
      if (!notification.read) {
        markNotificationRead(notification.id)
      }
      if (notification.link) {
        window.location.href = notification.link
        setShowNotifications(false)
      }
    },
    [markNotificationRead, setShowNotifications]
  )

  return (
    <AnimatePresence>
      {showNotifications && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, y: -8, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className="absolute right-0 top-full mt-2 w-80 sm:w-96 z-50 bg-white dark:bg-slate-950 border border-violet-200/60 dark:border-violet-800/30 rounded-xl shadow-lg shadow-violet-500/5 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-violet-100 dark:border-violet-800/30">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {t('notifications.title')}
              </h3>
              {unreadCount > 0 && (
                <span className="min-w-[20px] h-5 flex items-center justify-center px-1.5 text-[10px] font-bold text-white bg-violet-600 rounded-full">
                  {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-200 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <Bell className="w-8 h-8 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">
                  {t('notifications.noNotifications')}
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {notifications.map((notification, i) => (
                  <motion.button
                    key={notification.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ delay: i * 0.03, type: 'spring', stiffness: 500, damping: 30 }}
                    onClick={() => handleNotificationClick(notification)}
                    className={cn(
                      'w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-violet-50/60 dark:hover:bg-violet-900/10 transition-colors border-b border-border/40 last:border-b-0',
                      !notification.read && 'bg-violet-50/40 dark:bg-violet-900/10'
                    )}
                  >
                    {/* Icon */}
                    <div className="flex-shrink-0 mt-0.5 w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center">
                      {notificationIcon(notification.type)}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground leading-snug">
                        {notification.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {notification.body}
                      </p>
                      <p className="text-[10px] text-muted-foreground/70 mt-1">
                        {timeAgo(notification.createdAt)}
                      </p>
                    </div>

                    {/* Unread dot */}
                    {!notification.read && (
                      <span className="flex-shrink-0 mt-2 w-2 h-2 rounded-full bg-violet-500" />
                    )}
                  </motion.button>
                ))}
              </AnimatePresence>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}