'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Import, X, Loader2, Youtube, AlertCircle } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { useT } from '@/i18n'

interface ImportPlaylistProps {
  open: boolean
  onClose: () => void
  onImported: () => void
}

export function ImportPlaylist({ open, onClose, onImported }: ImportPlaylistProps) {
  const { t } = useT()
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')

  const handleImport = async () => {
    if (!url.trim() || importing) return
    try {
      setImporting(true)
      setError('')
      const result = await apiFetch('/api/playlists/import', {
        method: 'POST',
        body: JSON.stringify({ url: url.trim(), name: name.trim() || undefined }),
      })
      onImported()
      // Reset
      setUrl('')
      setName('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('playlist.importError'))
    } finally {
      setImporting(false)
    }
  }

  const handleClose = () => {
    if (!importing) {
      setUrl('')
      setName('')
      setError('')
      onClose()
    }
  }

  // Try to auto-extract a playlist name from the URL
  const handleUrlChange = (value: string) => {
    setUrl(value)
    if (!name.trim()) {
      const match = value.match(/[?&]list=([a-zA-Z0-9_-]+)/)
      if (match) {
        setName(`Imported ${match[1].slice(0, 8)}`)
      }
    }
  }

  if (!open) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
        onClick={handleClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.15 }}
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-violet-100 dark:border-violet-800/30 w-full max-w-md mx-4 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 pb-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center">
                <Youtube className="w-4 h-4 text-white" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">{t('playlist.importTitle')}</h2>
                <p className="text-[11px] text-muted-foreground">{t('playlist.importDesc')}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              disabled={importing}
              className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 space-y-3">
            {/* URL Input */}
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">{t('playlist.playlistUrl')}</label>
              <input
                type="text"
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleImport()}
                placeholder="https://www.youtube.com/playlist?list=..."
                disabled={importing}
                autoFocus
                className="w-full px-3 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50 placeholder:text-muted-foreground/60"
              />
            </div>

            {/* Name Input */}
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">
                {t('playlist.playlistName')} <span className="text-muted-foreground">({t('common.add').toLowerCase()})</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleImport()}
                placeholder={t('playlist.autoName')}
                disabled={importing}
                className="w-full px-3 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50 placeholder:text-muted-foreground/60"
              />
            </div>

            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/30"
                >
                  <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Info note */}
            {!error && (
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {t('playlist.importNote')}
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 pb-5 flex gap-2 justify-end">
            <button
              onClick={handleClose}
              disabled={importing}
              className="px-4 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={handleImport}
              disabled={importing || !url.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-medium hover:from-violet-700 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {importing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t('playlist.importing')}
                </>
              ) : (
                <>
                  <Import className="w-3.5 h-3.5" />
                  {t('playlist.importButton')}
                </>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}