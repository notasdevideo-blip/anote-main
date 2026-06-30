'use client'

import { useEffect, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { useT } from '@/i18n'

const shortcuts = [
  { key: 'Space', label: 'shortcuts.playPause' },
  { key: '→', label: 'shortcuts.seekForward' },
  { key: '←', label: 'shortcuts.seekBackward' },
  { key: 'N', label: 'shortcuts.newAnnotation' },
  { key: 'Cmd/Ctrl + Enter', label: 'shortcuts.saveAnnotation' },
  { key: 'B', label: 'shortcuts.toggleSidebar' },
  { key: '/', label: 'shortcuts.search' },
  { key: 'Esc', label: 'shortcuts.escape' },
  { key: '?', label: 'shortcuts.openShortcuts' },
  { key: 'J', label: 'shortcuts.nextAnnotation' },
  { key: 'K', label: 'shortcuts.prevAnnotation' },
] as const

const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
}

const modalVariants = {
  hidden: { opacity: 0, scale: 0.92, y: 20 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 400, damping: 30 },
  },
  exit: {
    opacity: 0,
    scale: 0.92,
    y: 20,
    transition: { duration: 0.15 },
  },
}

export function KeyboardShortcuts() {
  const { showShortcuts, setShowShortcuts } = useAppStore()
  const { t } = useT()

  const handleClose = useCallback(() => {
    setShowShortcuts(false)
  }, [setShowShortcuts])

  useEffect(() => {
    if (!showShortcuts) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showShortcuts, handleClose])

  return (
    <AnimatePresence>
      {showShortcuts && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={handleClose}
            aria-hidden="true"
          />

          {/* Modal */}
          <motion.div
            className="relative z-10 w-full max-w-lg rounded-2xl border border-border bg-background p-6 shadow-2xl shadow-violet-500/10"
            variants={modalVariants}
            role="dialog"
            aria-modal="true"
            aria-label={t('shortcuts.title')}
          >
            {/* Header */}
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {t('shortcuts.title')}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {t('shortcuts.description')}
                </p>
              </div>
              <button
                onClick={handleClose}
                className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label={t('common.close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Shortcuts grid */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-3">
              {shortcuts.map((shortcut) => (
                <div
                  key={shortcut.key}
                  className="flex items-center justify-between gap-3 py-1"
                >
                  <kbd className="px-2 py-1 rounded bg-muted text-xs font-mono border border-border whitespace-nowrap">
                    {shortcut.key}
                  </kbd>
                  <span className="text-sm text-muted-foreground text-right truncate">
                    {t(shortcut.label)}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
