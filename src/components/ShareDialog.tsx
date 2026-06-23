'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Share2,
  Copy,
  Check,
  Plus,
  Trash2,
  Mail,
  Shield,
  Eye,
  Pencil,
  Link2,
  Users,
} from 'lucide-react'
import { useAppStore, type VideoShare } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

interface ShareDialogProps {
  videoId: string
  open: boolean
  onClose: () => void
}

export function ShareDialog({ videoId, open, onClose }: ShareDialogProps) {
  const { userId, shares, setShares, addShare, removeShare, updateSharePermission } = useAppStore()
  const [email, setEmail] = useState('')
  const [permission, setPermission] = useState<'view' | 'edit'>('view')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)

  const loadShares = useCallback(async () => {
    if (!userId || !videoId) return
    try {
      setLoading(true)
      const data = await apiFetch(`/api/videos/${videoId}/shares`)
      setShares(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [userId, videoId, setShares])

  useEffect(() => {
    if (open) {
      loadShares()
      setEmail('')
      setError('')
      setPermission('view')
    }
  }, [open, loadShares])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose])

  const handleInvite = async () => {
    if (!email.trim() || !userId) return
    setError('')
    setInviteLoading(true)
    try {
      const share = await apiFetch(`/api/videos/${videoId}/shares`, {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), permission }),
      })
      addShare(share)
      setEmail('')
      setPermission('view')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to invite'
      setError(message)
    } finally {
      setInviteLoading(false)
    }
  }

  const handleRemoveShare = async (shareId: string) => {
    if (!userId) return
    try {
      await apiFetch(`/api/videos/${videoId}/shares`, {
        method: 'DELETE',
        body: JSON.stringify({ shareId }),
      })
      removeShare(shareId)
    } catch (err) {
      console.error(err)
    }
  }

  const handleTogglePermission = async (share: VideoShare) => {
    if (!userId) return
    const newPerm = share.permission === 'view' ? 'edit' : 'view'
    try {
      const updated = await apiFetch(`/api/shares/${share.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ permission: newPerm }),
      })
      updateSharePermission(share.id, newPerm)
    } catch (err) {
      console.error(err)
    }
  }

  const getShareLink = (share: VideoShare) => {
    if (typeof window === 'undefined') return ''
    return `${window.location.origin}/share/${share.token}`
  }

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIndex(id)
      setTimeout(() => setCopiedIndex(null), 2000)
    } catch {}
  }

  const copyAllLinks = async () => {
    const allLinks = shares
      .map((s) => `${getShareLink(s)} (${s.sharedWithEmail} - ${s.permission})`)
      .join('\n')
    if (!allLinks) return
    try {
      await navigator.clipboard.writeText(allLinks)
      setCopiedAll(true)
      setTimeout(() => setCopiedAll(false), 2000)
    } catch {}
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        ref={overlayRef}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Dialog */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="relative w-full max-w-lg rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950 shadow-2xl shadow-violet-500/10 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-violet-50 dark:border-violet-800/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
              <Share2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Share Video</h2>
              <p className="text-[11px] text-muted-foreground">Invite collaborators via email</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Invite form */}
          <div className="space-y-3">
            <label className="block text-xs font-medium text-foreground">Invite by email</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input
                  ref={inputRef}
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError('') }}
                  onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
                  placeholder="collaborator@example.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                />
              </div>
              <button
                onClick={handleInvite}
                disabled={inviteLoading || !email.trim()}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] flex items-center gap-1.5"
              >
                {inviteLoading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Invite</span>
              </button>
            </div>

            {/* Permission selector */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPermission('view')}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg text-[11px] font-medium px-3 py-1.5 border transition-all',
                  permission === 'view'
                    ? 'bg-blue-100 text-blue-700 border-blue-300'
                    : 'bg-white dark:bg-slate-900/50 text-muted-foreground border-violet-100 dark:border-violet-800/30'
                )}
              >
                <Eye className="w-3 h-3" />
                Can View
              </button>
              <button
                type="button"
                onClick={() => setPermission('edit')}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg text-[11px] font-medium px-3 py-1.5 border transition-all',
                  permission === 'edit'
                    ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                    : 'bg-white dark:bg-slate-900/50 text-muted-foreground border-violet-100 dark:border-violet-800/30'
                )}
              >
                <Pencil className="w-3 h-3" />
                Can Edit
              </button>
            </div>

            {error && (
              <p className="text-xs text-red-500">{error}</p>
            )}
          </div>

          {/* Shares list */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse flex items-center gap-3 p-3 rounded-xl border border-violet-100 dark:border-violet-800/20">
                  <div className="w-8 h-8 rounded-full bg-muted" />
                  <div className="flex-1">
                    <div className="h-3 bg-muted rounded w-32" />
                    <div className="h-2 bg-muted rounded w-16 mt-1.5" />
                  </div>
                </div>
              ))}
            </div>
          ) : shares.length === 0 ? (
            <div className="text-center py-6">
              <Users className="w-8 h-8 text-violet-300 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">No collaborators yet</p>
              <p className="text-[10px] text-muted-foreground mt-1">
                Invite someone by email to get started
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  Collaborators ({shares.length})
                </span>
                {shares.length > 1 && (
                  <button
                    onClick={copyAllLinks}
                    className="inline-flex items-center gap-1 text-[10px] text-violet-600 dark:text-violet-400 hover:text-violet-800 transition-colors"
                  >
                    {copiedAll ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedAll ? 'Copied all' : 'Copy all links'}
                  </button>
                )}
              </div>

              <AnimatePresence>
                {shares.map((share) => (
                  <motion.div
                    key={share.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="group flex items-center gap-3 p-3 rounded-xl border border-violet-100 dark:border-violet-800/20 bg-violet-50/30 dark:bg-violet-950/10 hover:border-violet-200 dark:hover:border-violet-700/30 transition-all"
                  >
                    {/* Avatar placeholder */}
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                        {share.sharedWithEmail.charAt(0).toUpperCase()}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {share.sharedWithEmail}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Invited {new Date(share.createdAt).toLocaleDateString()}
                      </p>
                    </div>

                    {/* Permission toggle */}
                    <button
                      onClick={() => handleTogglePermission(share)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-lg text-[10px] font-medium px-2 py-1 border transition-all',
                        share.permission === 'edit'
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                          : 'bg-blue-100 text-blue-700 border-blue-300'
                      )}
                      title="Click to toggle permission"
                    >
                      {share.permission === 'edit' ? (
                        <><Pencil className="w-2.5 h-2.5" /> Edit</>
                      ) : (
                        <><Eye className="w-2.5 h-2.5" /> View</>
                      )}
                    </button>

                    {/* Copy link */}
                    <button
                      onClick={() => copyToClipboard(getShareLink(share), share.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors opacity-0 group-hover:opacity-100"
                      title="Copy share link"
                    >
                      {copiedIndex === share.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Remove */}
                    <button
                      onClick={() => handleRemoveShare(share.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors opacity-0 group-hover:opacity-100"
                      title="Remove access"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* Info note */}
          <div className="flex items-start gap-2 p-3 rounded-xl bg-violet-50/50 dark:bg-violet-950/20 border border-violet-100/50 dark:border-violet-800/15">
            <Shield className="w-3.5 h-3.5 text-violet-500 mt-0.5 flex-shrink-0" />
            <div className="text-[10px] text-muted-foreground leading-relaxed">
              <strong className="text-foreground">View</strong> permission lets collaborators see and comment on annotations.
              <strong className="text-foreground"> Edit</strong> permission also allows adding, modifying, and deleting annotations.
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}