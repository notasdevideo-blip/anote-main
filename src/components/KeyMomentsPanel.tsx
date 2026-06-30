'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Star, Loader2, X, Sparkles, Check, Plus, Edit3, CheckCheck } from 'lucide-react'
import { apiFetch, formatTimestamp } from '@/lib/api'
import { useT } from '@/i18n'

interface KeyMoment {
  title: string
  timestamp: number
  endTimestamp: number | null
}

interface KeyMomentsPanelProps {
  open: boolean
  onClose: () => void
  videoId: string
  onAnnotationCreated?: () => void
}

export function KeyMomentsPanel({
  open,
  onClose,
  videoId,
  onAnnotationCreated,
}: KeyMomentsPanelProps) {
  const { t } = useT()
  const [moments, setMoments] = useState<KeyMoment[]>([])
  const [loading, setLoading] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [applyingIds, setApplyingIds] = useState<Set<number>>(new Set())
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editValue, setEditValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleExtract = useCallback(async () => {
    try {
      setExtracting(true)
      setError(null)
      const data = await apiFetch(`/api/videos/${videoId}/key-moments`, {
        method: 'POST',
      })
      setMoments(data.moments || [])
      if (!data.moments || data.moments.length === 0) {
        setError(t('keyMoments.noMomentsFound'))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed')
    } finally {
      setExtracting(false)
      setLoading(false)
    }
  }, [videoId, t])

  const applyMoment = useCallback(
    async (moment: KeyMoment, index: number) => {
      try {
        setApplyingIds((prev) => new Set(prev).add(index))
        await apiFetch(`/api/videos/${videoId}/annotations`, {
          method: 'POST',
          body: JSON.stringify({
            content: moment.title,
            timestamp: moment.timestamp,
            endTime: moment.endTimestamp,
            category: 'key-moment',
          }),
        })
        onAnnotationCreated?.()
      } catch (err) {
        console.error(err)
      } finally {
        setApplyingIds((prev) => {
          const next = new Set(prev)
          next.delete(index)
          return next
        })
      }
    },
    [videoId, onAnnotationCreated]
  )

  const applyAll = useCallback(async () => {
    const promises = moments.map((moment, i) => applyMoment(moment, i))
    await Promise.allSettled(promises)
  }, [moments, applyMoment])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-white dark:bg-slate-900 border-l border-rose-100 dark:border-rose-800/30 shadow-2xl shadow-rose-500/10 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-rose-50 dark:border-rose-800/20 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center shadow-sm shadow-rose-500/25">
                  <Star className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {t('keyMoments.title')}
                  </h3>
                  <p className="text-[10px] text-muted-foreground">
                    {moments.length > 0
                      ? `${moments.length} ${t('keyMoments.moments')}`
                      : t('keyMoments.extractHint')}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Extract button */}
            <div className="px-4 pt-4 shrink-0 space-y-2">
              <button
                onClick={handleExtract}
                disabled={extracting}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-lg shadow-rose-500/25 hover:shadow-rose-500/40 disabled:opacity-50 transition-[scale,box-shadow,background-color] active:scale-[0.96]"
              >
                {extracting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {extracting ? t('keyMoments.extracting') : t('keyMoments.extract')}
              </button>

              {moments.length > 0 && (
                <button
                  onClick={applyAll}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium border border-rose-200 dark:border-rose-800/30 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  {t('keyMoments.applyAll')}
                </button>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="px-4 pt-3 shrink-0">
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/30 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                  {error}
                </div>
              </div>
            )}

            {/* Moments list */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
              {extracting && moments.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-5 h-5 text-rose-400 animate-spin" />
                </div>
              ) : moments.length === 0 && !error ? (
                <div className="text-center py-12">
                  <Star className="w-8 h-8 text-rose-200 dark:text-rose-800 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    {t('keyMoments.noMoments')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('keyMoments.noMomentsDesc')}
                  </p>
                </div>
              ) : (
                moments.map((moment, index) => (
                  <motion.div
                    key={index}
                    layout
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="group rounded-xl border border-rose-100 dark:border-rose-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm p-3 space-y-2 hover:border-rose-300 dark:hover:border-rose-600/50 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        {editingId === index ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  setMoments((prev) =>
                                    prev.map((m, i) =>
                                      i === index ? { ...m, title: editValue } : m
                                    )
                                  )
                                  setEditingId(null)
                                } else if (e.key === 'Escape') {
                                  setEditingId(null)
                                }
                              }}
                              className="flex-1 text-sm font-medium bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-700/50 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-rose-400"
                              autoFocus
                            />
                            <button
                              onClick={() => {
                                setMoments((prev) =>
                                  prev.map((m, i) =>
                                    i === index ? { ...m, title: editValue } : m
                                  )
                                )
                                setEditingId(null)
                              }}
                              className="shrink-0 p-1 rounded-md text-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 transition-colors"
                              title="Save"
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <p className="text-sm font-medium text-foreground line-clamp-2">
                            {moment.title}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 px-1.5 py-0.5 rounded">
                            <span className="text-[9px]">&#9654;</span>
                            {formatTimestamp(moment.timestamp)}
                          </span>
                          {moment.endTimestamp !== null && (
                            <span className="text-[10px] text-muted-foreground">
                              &rarr; {formatTimestamp(moment.endTimestamp)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => {
                            setEditingId(index)
                            setEditValue(moment.title)
                          }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 opacity-0 group-hover:opacity-100 transition-all"
                          title="Edit title"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => applyMoment(moment, index)}
                          disabled={applyingIds.has(index)}
                          className="shrink-0 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors disabled:opacity-50"
                          title={t('keyMoments.applyAsAnnotation')}
                        >
                          {applyingIds.has(index) ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
