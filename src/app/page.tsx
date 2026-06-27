'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { Layout } from '@/components/Layout'
import { Dashboard } from '@/components/Dashboard'
import { AnnotateView } from '@/components/AnnotateView'
import { ProfileView } from '@/components/ProfileView'
import { WorkspaceView } from '@/components/WorkspaceView'
import { WorkspaceDetailView } from '@/components/WorkspaceDetailView'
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
  const { userId, setUserId, setUser, view, currentWorkspace } = useAppStore()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      // Check for existing user in localStorage
      let uid = localStorage.getItem('annotube_user_id')

      if (uid) {
        // Verify user still exists
        try {
          const profile = await apiFetch('/api/profile')
          setUserId(uid)
          setUser(profile)
        } catch {
          uid = null
        }
      }

      if (!uid) {
        // Create a new user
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

      setReady(true)
    }

    init()
  }, [setUserId, setUser])

  if (!ready) return <InitLoader />

  return (
    <Layout>
      {view === 'dashboard' && <Dashboard />}
      {view === 'annotate' && <AnnotateView />}
      {view === 'profile' && <ProfileView />}
      {view === 'workspace' && (currentWorkspace ? <WorkspaceDetailView /> : <WorkspaceView />)}
    </Layout>
  )
}