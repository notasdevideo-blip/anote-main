'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  Users,
  Video,
  ChevronRight,
  Sparkles,
  Trash2,
  Pencil,
  Check,
  X,
} from 'lucide-react'
import { useAppStore, type Workspace } from '@/store/useAppStore'
import { apiFetch, timeAgo } from '@/lib/api'
import { useT } from '@/i18n'

export function WorkspaceView() {
  const {
    workspaces,
    setWorkspaces,
    addWorkspace,
    removeWorkspace,
    updateWorkspace,
    setCurrentWorkspace,
    setView,
    userId,
  } = useAppStore()

  const { t } = useT()

  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  const fetchWorkspaces = useCallback(async () => {
    if (!userId) return
    try {
      setLoading(true)
      const data = await apiFetch('/api/workspaces')
      setWorkspaces(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [userId, setWorkspaces])

  useEffect(() => {
    fetchWorkspaces()
  }, [fetchWorkspaces])

  const handleCreate = async () => {
    if (!newName.trim() || saving) return
    try {
      setSaving(true)
      const ws = await apiFetch('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() }),
      })
      addWorkspace(ws)
      setNewName('')
      setNewDesc('')
      setCreating(false)
    } catch (err) {
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      setDeleting(id)
      await apiFetch(`/api/workspaces/${id}`, { method: 'DELETE' })
      removeWorkspace(id)
    } catch (err) {
      console.error(err)
    } finally {
      setDeleting(null)
    }
  }

  const handleStartEdit = (ws: Workspace) => {
    setEditingId(ws.id)
    setEditName(ws.name)
    setEditDesc(ws.description)
  }

  const handleSaveEdit = async () => {
    if (!editingId || !editName.trim()) return
    try {
      const updated = await apiFetch(`/api/workspaces/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editName.trim(), description: editDesc.trim() }),
      })
      updateWorkspace(editingId, updated)
      setEditingId(null)
    } catch (err) {
      console.error(err)
    }
  }

  const openWorkspace = (ws: Workspace) => {
    setCurrentWorkspace(ws)
    setView('workspace')
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            {t('workspace.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t('workspace.description')}
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-[scale,box-shadow,background-color] duration-200 active:scale-[0.96]"
        >
          <Plus className="w-4 h-4" />
          {t('workspace.newWorkspace')}
        </button>
      </div>

      {/* Create workspace form */}
      <AnimatePresence>
        {creating && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="rounded-2xl border border-violet-200 dark:border-violet-700/40 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-5"
          >
            <h3 className="text-sm font-semibold text-foreground mb-4">{t('workspace.createWorkspace')}</h3>
            <div className="space-y-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder={t('workspace.workspaceName')}
                autoFocus
                className="w-full px-4 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder={t('workspace.descriptionOptional')}
                className="w-full px-4 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
              />
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => { setCreating(false); setNewName(''); setNewDesc('') }}
                  className="px-4 py-2 rounded-xl text-sm text-muted-foreground hover:bg-muted transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={handleCreate}
                  disabled={saving || !newName.trim()}
                  className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    t('common.create')
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading state */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse rounded-2xl border border-violet-100 dark:border-violet-800/20 p-5 space-y-3">
              <div className="h-5 bg-muted rounded-lg w-3/4" />
              <div className="h-3 bg-muted rounded-lg w-full" />
              <div className="h-3 bg-muted rounded-lg w-1/2" />
            </div>
          ))}
        </div>
      ) : workspaces.length === 0 ? (
        /* Empty state */
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-20 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-100 to-indigo-100 dark:from-violet-900/30 dark:to-indigo-900/30 flex items-center justify-center mb-4">
            <Users className="w-8 h-8 text-violet-400" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">{t('workspace.noWorkspaces')}</h3>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            {t('workspace.noWorkspacesDesc')}
          </p>
          <button
            onClick={() => setCreating(true)}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> {t('workspace.createFirstWorkspace')}
          </button>
        </motion.div>
      ) : (
        /* Workspace grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {workspaces.map((ws, i) => (
              <motion.div
                key={ws.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ delay: i * 0.05 }}
                className="group relative rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200"
              >
                {/* Gradient header bar */}
                <div className="h-2 bg-gradient-to-r from-violet-500 to-indigo-500" />

                <div className="p-5">
                  {editingId === ws.id ? (
                    /* Inline edit mode */
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSaveEdit(); if (e.key === 'Escape') setEditingId(null) }}
                        autoFocus
                        className="w-full px-3 py-2 rounded-lg border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950/50 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                      <input
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSaveEdit(); if (e.key === 'Escape') setEditingId(null) }}
                        placeholder={t('workspace.descriptionLabel')}
                        className="w-full px-3 py-2 rounded-lg border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                      <div className="flex gap-1.5 justify-end">
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={handleSaveEdit}
                          className="p-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Title + actions */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3
                          className="text-sm font-semibold text-foreground leading-snug cursor-pointer hover:text-violet-600 dark:hover:text-violet-400 transition-colors line-clamp-2"
                          onClick={() => openWorkspace(ws)}
                        >
                          {ws.name}
                        </h3>
                        {ws.ownerId === userId && (
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            <button
                              onClick={() => handleStartEdit(ws)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDelete(ws.id)}
                              disabled={deleting === ws.id}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                            >
                              {deleting === ws.id ? (
                                <div className="w-3 h-3 border border-red-300 border-t-red-600 rounded-full animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Description */}
                      {ws.description && (
                        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                          {ws.description}
                        </p>
                      )}

                      {/* Stats */}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="w-3 h-3 text-violet-400" />
                          {ws._count?.members ?? 0} {((ws._count?.members ?? 0) !== 1) ? t('common.members') : t('common.member')}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Video className="w-3 h-3 text-violet-400" />
                          {ws._count?.videos ?? 0} {((ws._count?.videos ?? 0) !== 1) ? t('common.videos') : t('common.video')}
                        </span>
                      </div>

                      {/* Owner info */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center">
                            <span className="text-[8px] font-bold text-violet-700 dark:text-violet-300">
                              {(ws.owner?.name || '?').charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            {ws.owner?.name || t('common.unknown')}
                          </span>
                        </div>

                        {/* Open button */}
                        <button
                          onClick={() => openWorkspace(ws)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-200 transition-colors"
                        >
                          {t('workspace.open')}
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Created time */}
                      <p className="text-[10px] text-muted-foreground/60 mt-2">
                        {timeAgo(ws.createdAt)}
                      </p>
                    </>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Info section */}
      {!loading && workspaces.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-2xl border border-violet-100 dark:border-violet-800/20 bg-gradient-to-r from-violet-50/50 to-indigo-50/50 dark:from-violet-950/10 dark:to-indigo-950/10 p-5"
        >
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4 text-violet-500" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-foreground mb-1">{t('workspace.collaborationTips')}</h3>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>{t('workspace.tip1')}</li>
                <li>{t('workspace.tip2')}</li>
                <li>{t('workspace.tip3')}</li>
              </ul>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  )
}