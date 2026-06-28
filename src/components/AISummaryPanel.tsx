'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, X, RotateCcw, ChevronDown, ChevronUp, Loader2 } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'

/**
 * Simple markdown-like renderer: supports ## headers, **bold**, - bullet lists, and newlines.
 */
function renderMarkdown(text: string) {
  const lines = text.split('\n')
  const elements: React.ReactNode[] = []
  let key = 0

  for (const line of lines) {
    if (line.startsWith('## ')) {
      elements.push(
        <h4 key={key++} className="text-xs font-semibold text-foreground mt-3 mb-1.5 first:mt-0">
          {line.slice(3)}
        </h4>
      )
    } else if (line.startsWith('### ')) {
      elements.push(
        <h5 key={key++} className="text-[11px] font-semibold text-foreground mt-2 mb-1 first:mt-0">
          {line.slice(4)}
        </h5>
      )
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      elements.push(
        <li key={key++} className="text-xs text-foreground/90 leading-relaxed ml-3 list-disc marker:text-violet-400">
          {renderInline(line.slice(2))}
        </li>
      )
    } else if (/^\d+\.\s/.test(line)) {
      elements.push(
        <li key={key++} className="text-xs text-foreground/90 leading-relaxed ml-3 list-decimal marker:text-violet-400">
          {renderInline(line.replace(/^\d+\.\s/, ''))}
        </li>
      )
    } else if (line.trim() === '') {
      elements.push(<div key={key++} className="h-2" />)
    } else {
      elements.push(
        <p key={key++} className="text-xs text-foreground/90 leading-relaxed">
          {renderInline(line)}
        </p>
      )
    }
  }
  return elements
}

function renderInline(text: string) {
  // Split on **bold** patterns
  const parts = text.split(/\*\*(.*?)\*\*/g)
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

export function AISummaryPanel({ videoId }: { videoId: string }) {
  const { t } = useT()
  const {
    aiPanelSummary,
    setAiPanelSummary,
    aiPanelLoading,
    setAiPanelLoading,
    showAiPanel,
    setShowAiPanel,
  } = useAppStore()

  const [error, setError] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState(false)

  const cachedSummary = aiPanelSummary[videoId]
  const isLoading = aiPanelLoading === videoId

  const handleGenerate = async () => {
    setError(null)
    try {
      setAiPanelLoading(videoId)
      const data = await apiFetch(`/api/videos/${videoId}/ai-panel-summary`, {
        method: 'POST',
      })
      if (data.error) throw new Error(data.error)
      setAiPanelSummary(videoId, data.summary)
    } catch (err) {
      console.error('AI panel summary error:', err)
      setError(err instanceof Error ? err.message : t('ai.error'))
    } finally {
      setAiPanelLoading(null)
    }
  }

  const handleRegenerate = () => {
    setAiPanelSummary(videoId, '')
    setError(null)
    handleGenerate()
  }

  const handleClose = () => {
    setShowAiPanel(false)
    setCollapsed(false)
  }

  return (
    <AnimatePresence>
      {showAiPanel && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
          className="overflow-hidden"
        >
          <div className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-gradient-to-br from-violet-50/80 via-white to-purple-50/50 dark:from-violet-950/20 dark:via-slate-950/40 dark:to-purple-950/20 backdrop-blur-sm">
            {/* Header */}
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-violet-100/60 dark:border-violet-800/20">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="text-xs font-semibold text-foreground">{t('ai.panelTitle')}</span>
              </div>
              <div className="flex items-center gap-1">
                {cachedSummary && !isLoading && (
                  <button
                    onClick={handleRegenerate}
                    className="p-1.5 rounded-lg hover:bg-violet-100 dark:hover:bg-violet-900/30 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                    title={t('ai.regenerate')}
                  >
                    <RotateCcw className="w-3 h-3 text-violet-500" />
                  </button>
                )}
                {cachedSummary && !isLoading && (
                  <button
                    onClick={() => setCollapsed(!collapsed)}
                    className="p-1.5 rounded-lg hover:bg-violet-100 dark:hover:bg-violet-900/30 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                    title={collapsed ? t('ai.expand') : t('ai.collapse')}
                  >
                    {collapsed ? (
                      <ChevronDown className="w-3 h-3 text-muted-foreground" />
                    ) : (
                      <ChevronUp className="w-3 h-3 text-muted-foreground" />
                    )}
                  </button>
                )}
                <button
                  onClick={handleClose}
                  className="p-1.5 rounded-lg hover:bg-violet-100 dark:hover:bg-violet-900/30 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                  aria-label={t('common.close')}
                >
                  <X className="w-3 h-3 text-muted-foreground" />
                </button>
              </div>
            </div>

            {/* Body */}
            <AnimatePresence mode="wait">
              {!collapsed && (
                <motion.div
                  key="body"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="px-3.5 py-3"
                >
                  {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-6 gap-3">
                      <div className="relative">
                        <Loader2 className="w-6 h-6 text-violet-500 animate-spin" />
                        <Sparkles className="w-3 h-3 text-violet-300 absolute -top-1 -right-1 animate-pulse" />
                      </div>
                      <p className="text-xs text-muted-foreground">{t('ai.analyzing')}</p>
                    </div>
                  ) : error ? (
                    <div className="text-center py-4">
                      <p className="text-xs text-red-500 mb-3">{error}</p>
                      <button
                        onClick={handleGenerate}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-100 dark:bg-violet-900/30 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-200 dark:hover:bg-violet-900/50 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {t('ai.retry')}
                      </button>
                    </div>
                  ) : cachedSummary ? (
                    <div className="space-y-0.5 max-h-[40vh] overflow-y-auto pr-1 scrollbar-thin">
                      {renderMarkdown(cachedSummary)}
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                        <Sparkles className="w-5 h-5 text-violet-400" />
                      </div>
                      <p className="text-xs text-muted-foreground mb-3 max-w-[240px] mx-auto">
                        {t('ai.panelDesc')}
                      </p>
                      <button
                        onClick={handleGenerate}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-all',
                          'bg-gradient-to-r from-violet-600 to-purple-600 text-white',
                          'shadow-md shadow-violet-500/20 hover:shadow-violet-500/40 hover:scale-[1.02]',
                          'active:scale-[0.98]'
                        )}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {t('ai.generateSummary')}
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}