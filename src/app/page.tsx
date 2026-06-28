'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { Layout } from '@/components/Layout'
import { Dashboard } from '@/components/Dashboard'
import { AnnotateView } from '@/components/AnnotateView'
import { WorkspaceView } from '@/components/WorkspaceView'
import { WorkspaceDetailView } from '@/components/WorkspaceDetailView'
import { KeyboardShortcuts } from '@/components/KeyboardShortcuts'
import { OnboardingFlow } from '@/components/OnboardingFlow'
import { useT } from '@/i18n'

function InitLoader() {
  const { t } = useT()
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center mb-4 shadow-lg shadow-violet-500/30 animate-pulse">
        <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      </div>
      <p className="text-sm text-muted-foreground animate-pulse">{t('common.loading')}</p>
    </div>
  )
}

export default function Home() {
  const { userId, setUserId, setUser, view, currentWorkspace, setShowOnboarding, setShowShortcuts, setView, setSidebarOpen, setNotificationSearch, setAnnotationSearch } = useAppStore()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      let uid = localStorage.getItem('annotube_user_id')

      if (uid) {
        try {
          const profile = await apiFetch('/api/profile')
          setUserId(uid)
          setUser(profile)
        } catch {
          uid = null
        }
      }

      if (!uid) {
        const id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)
        const email = `user_${id.slice(0, 8)}@annotube.app`
        try {
          const user = await apiFetch('/api/profile', {
            method: 'POST',
            body: JSON.stringify({ email, name: `Annotator ${id.slice(0, 6)}` }),
          })
          localStorage.setItem('annotube_user_id', user.id)
          setUserId(user.id)
          setUser(user)
        } catch (err) {
          console.error('Failed to create user:', err)
        }
      }

      if (!localStorage.getItem('annotube_onboarded')) {
        setShowOnboarding(true)
      }

      setReady(true)
    }

    init()
  }, [setUserId, setUser, setShowOnboarding])

  // Fetch notifications periodically
  useEffect(() => {
    if (!ready || !userId) return
    const fetchNotifications = async () => {
      try {
        const data = await apiFetch('/api/notifications')
        useAppStore.getState().setNotifications(data.notifications || data)
        useAppStore.getState().setUnreadCount(data.unreadCount || (data.notifications || data).filter((n: { read: boolean }) => !n.read).length)
      } catch {
        // silently fail
      }
    }
    fetchNotifications()
    const interval = setInterval(fetchNotifications, 30000)
    return () => clearInterval(interval)
  }, [ready, userId])

  // Global keyboard shortcuts
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't trigger when typing in inputs/textareas
    const target = e.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      if (e.key === 'Escape') {
        target.blur()
      }
      return
    }

    if (e.key === '?') {
      e.preventDefault()
      setShowShortcuts(true)
    } else if (e.key === '/') {
      e.preventDefault()
      // Focus the search input in the current view
      const searchInput = document.querySelector<HTMLInputElement>('input[placeholder*="Search"]')
      searchInput?.focus()
    } else if (e.key === 'b' || e.key === 'B') {
      if (view === 'annotate') {
        setSidebarOpen(!useAppStore.getState().sidebarOpen)
      }
    } else if (e.key === 'Escape') {
      setShowShortcuts(false)
      useAppStore.getState().setShowNotifications(false)
    }
  }, [setShowShortcuts, view, setSidebarOpen])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  if (!ready) return <InitLoader />

  return (
    <>
      <OnboardingFlow />
      <KeyboardShortcuts />
      <Layout>
        {view === 'dashboard' && <Dashboard />}
        {view === 'annotate' && <AnnotateView />}
        {view === 'workspace' && (currentWorkspace ? <WorkspaceDetailView /> : <WorkspaceView />)}
      </Layout>
    </>
  )
}