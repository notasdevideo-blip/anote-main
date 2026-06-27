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
  Loader2,
  UserPlus,
  AlertCircle,
} from 'lucide-react'
import { useAppStore, type VideoShare } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'

interface ShareDialogProps {
  videoId: string
  open: boolean
  onClose: () => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Split pasted text into individual email tokens (comma, semicolon, space, newline) */
function parseEmails(text: string): string[] {
  return text
    .split(/[,;\s\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0)
}

export function ShareDialog({ videoId, open, onClose }: ShareDialogProps) {
  const { t } = useT()
  const { userId, shares, setShares, addShare, removeShare, updateSharePermission } = useAppStore()
  const [inputValue, setInputValue] = useState('')
  const [emailChips, setEmailChips] = useState<string[]>([])
  const [permission, setPermission] = useState<'view' | 'edit'>('view')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)
  const [error, setError] = useState('')
  const [batchResult, setBatchResult] = useState<{
    created: number
    updated: number
    skipped: number
    total: number
  } | null>(null)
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
      setInputValue('')
      setEmailChips([])
      setError('')
      setPermission('view')
      setBatchResult(null)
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

  // ── Email chip management ──
  const addChipsFromText = useCallback((text: string) => {
    const parsed = parseEmails(text)
    if (parsed.length === 0) return

    setEmailChips((prev) => {
      const existing = new Set(prev)
      const newOnes = parsed.filter((e) => !existing.has(e))
      return [...prev, ...newOnes]
    })
    setInputValue('')
    setError('')
  }, [])

  const removeChip = useCallback((email: string) => {
    setEmailChips((prev) => prev.filter((e) => e !== email))
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ';' || e.key === 'Tab') {
      e.preventDefault()
      const trimmed = inputValue.trim()
      if (trimmed) {
        addChipsFromText(trimmed)
      }
    }
    if (e.key === 'Backspace' && inputValue === '' && emailChips.length > 0) {
      removeChip(emailChips[emailChips.length - 1])
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text')
    const parsed = parseEmails(pasted)
    if (parsed.length > 1) {
      // Multi-email paste — add all as chips
      e.preventDefault()
      addChipsFromText(pasted)
    }
    // Single email paste falls through to normal input handling
  }

  const handleBlur = () => {
    if (inputValue.trim()) {
      addChipsFromText(inputValue)
    }
  }

  // ── Validate all chips ──
  const invalidChips = emailChips.filter((e) => !EMAIL_RE.test(e))

  // ── Invite (single or batch) ──
  const handleInvite = async () => {
    if (!userId) return

    // Determine which emails to send
    let emailsToSend: string[] = []
    if (emailChips.length > 0) {
      if (invalidChips.length > 0) {
        setError(t('share.invalidEmail', { email: invalidChips[0] }))
        return
      }
      emailsToSend = emailChips
    } else if (inputValue.trim()) {
      const email = inputValue.trim().toLowerCase()
      if (!EMAIL_RE.test(email)) {
        setError(t('share.invalidEmailShort'))
        return
      }
      emailsToSend = [email]
    } else {
      return
    }

    setError('')
    setBatchResult(null)
    setInviteLoading(true)

    try {
      if (emailsToSend.length === 1) {
        // Single invite — use existing endpoint
        const share = await apiFetch(`/api/videos/${videoId}/shares`, {
          method: 'POST',
          body: JSON.stringify({ email: emailsToSend[0], permission }),
        })
        addShare(share)
      } else {
        // Batch invite
        const data = await apiFetch(`/api/videos/${videoId}/shares/batch`, {
          method: 'POST',
          body: JSON.stringify({ emails: emailsToSend, permission }),
        })
        // Add all created/updated shares to store
        for (const r of data.results) {
          if (r.share) {
            addShare({
              ...r.share,
              videoId,
              ownerId: userId,
              isActive: true,
              updatedAt: r.share.createdAt,
              video: { id: videoId, youtubeId: '', title: '', thumbnailUrl: '' },
              owner: { id: userId, name: '', email: '' },
            })
          }
        }
        setBatchResult(data.summary)
      }

      // Clear input
      setEmailChips([])
      setInputValue('')
      setPermission('view')
      // Reload to get fresh list
      await loadShares()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('share.failedToInvite')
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
              <h2 className="text-sm font-semibold text-foreground">{t('share.shareVideo')}</h2>
              <p className="text-[11px] text-muted-foreground">{t('share.inviteDesc')}</p>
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
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-foreground">{t('share.inviteByEmail')}</label>
              {emailChips.length > 0 && (
                <span className="text-[10px] text-muted-foreground">
                  {emailChips.length} {t(emailChips.length !== 1 ? 'common.recipients' : 'common.recipient')}
                </span>
              )}
            </div>

            {/* Email input with chips */}
            <div
              className={cn(
                'flex flex-wrap items-center gap-1.5 p-2 rounded-xl border transition-all min-h-[44px]',
                'bg-white dark:bg-slate-950/50',
                invalidChips.length > 0
                  ? 'border-red-300 dark:border-red-700 focus-within:ring-2 focus-within:ring-red-400'
                  : 'border-violet-100 dark:border-violet-800/30 focus-within:ring-2 focus-within:ring-violet-500 focus-within:border-transparent'
              )}
              onClick={() => inputRef.current?.focus()}
            >
              <Mail className="w-3.5 h-3.5 text-muted-foreground ml-1 flex-shrink-0" />

              {/* Chips */}
              <AnimatePresence mode="popLayout">
                {emailChips.map((email) => {
                  const isValid = EMAIL_RE.test(email)
                  return (
                    <motion.span
                      key={email}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className={cn(
                        'inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg text-xs font-medium border transition-colors',
                        isValid
                          ? 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700'
                          : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-300 dark:border-red-700'
                      )}
                    >
                      <span className="max-w-[160px] truncate">{email}</span>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeChip(email) }}
                        className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </motion.span>
                  )
                })}
              </AnimatePresence>

              {/* Text input */}
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => { setInputValue(e.target.value); setError('') }}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                onBlur={handleBlur}
                placeholder={emailChips.length === 0 ? t('share.emailPlaceholder') : t('share.addMore')}
                className="flex-1 min-w-[120px] py-1 px-1 text-sm bg-transparent focus:outline-none placeholder:text-muted-foreground/50"
              />
            </div>

            {/* Hint when multiple emails pasted */}
            {emailChips.length > 1 && (
              <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Users className="w-3 h-3" />
                {t('share.inviteHint', { count: emailChips.length, recipient: t('common.recipients') })}
              </p>
            )}

            {/* Permission selector */}
            <div className="flex items-center gap-2">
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
                {t('share.canView')}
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
                {t('share.canEdit')}
              </button>

              {/* Invite button */}
              <button
                onClick={handleInvite}
                disabled={inviteLoading || (emailChips.length === 0 && !inputValue.trim()) || invalidChips.length > 0}
                className={cn(
                  'ml-auto px-4 py-1.5 rounded-lg text-xs font-medium shadow-lg transition-all flex items-center gap-1.5',
                  emailChips.length > 0
                    ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-violet-500/25 hover:shadow-violet-500/40'
                    : 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-violet-500/25 hover:shadow-violet-500/40',
                  'disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]'
                )}
              >
                {inviteLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {t('share.inviting')}
                  </>
                ) : emailChips.length > 1 ? (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    {t('share.inviteN', { count: emailChips.length })}
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    {t('share.inviteOne')}
                  </>
                )}
              </button>
            </div>

            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-1.5 text-xs text-red-500"
                >
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Batch result summary */}
            <AnimatePresence>
              {batchResult && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/30"
                >
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    <span className="font-medium">{t('share.nInvited', { count: batchResult.created })}</span>
                    {batchResult.updated > 0 && (
                      <span className="ml-1.5">
                        &middot; {t('share.permissionsUpdated', { count: batchResult.updated, permission: t(batchResult.updated !== 1 ? 'common.permissions' : 'common.permission') })}
                      </span>
                    )}
                    {batchResult.skipped > 0 && (
                      <span className="ml-1.5 text-emerald-500 dark:text-emerald-400">
                        &middot; {t('share.alreadyShared', { count: batchResult.skipped })}
                      </span>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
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
              <p className="text-xs text-muted-foreground">{t('share.noCollaborators')}</p>
              <p className="text-[10px] text-muted-foreground mt-1">
                {t('share.noCollaboratorsDesc')}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  {t('share.collaborators', { count: shares.length })}
                </span>
                {shares.length > 1 && (
                  <button
                    onClick={copyAllLinks}
                    className="inline-flex items-center gap-1 text-[10px] text-violet-600 dark:text-violet-400 hover:text-violet-800 transition-colors"
                  >
                    {copiedAll ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedAll ? t('share.copiedAll') : t('share.copyAllLinks')}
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
                        {t('share.invitedDate', { date: new Date(share.createdAt).toLocaleDateString() })}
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
                      title={t('share.togglePermission')}
                    >
                      {share.permission === 'edit' ? (
                        <><Pencil className="w-2.5 h-2.5" /> {t('share.canEdit')}</>
                      ) : (
                        <><Eye className="w-2.5 h-2.5" /> {t('share.canView')}</>
                      )}
                    </button>

                    {/* Copy link */}
                    <button
                      onClick={() => copyToClipboard(getShareLink(share), share.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors opacity-0 group-hover:opacity-100"
                      title={t('share.copyShareLink')}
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
                      title={t('share.removeAccess')}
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
              {t('share.viewPermDesc')}
              {' '}
              {t('share.editPermDesc')}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}