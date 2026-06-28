'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { BrainCircuit, X, RotateCcw, ChevronDown, ChevronUp, Loader2, FileText, Clock, Tag, Lightbulb } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'

/**
 * Enhanced markdown renderer with support for ## headers, ### headers,
 * **bold**, - bullet lists, numbered lists, and newlines.
 */
function renderMarkdown(text: string) {
  const lines = text.split('\n')
  const elements: React.ReactNode[] = []
  let key = 0

  for (const line of lines) {
    if (line.startsWith('### ')) {
      elements.push(
        <h5 key={key++} className="text-[11px] font-semibold text-foreground mt-3 mb-1.5 first:mt-0 flex items-center gap-1.5">
          <div className="w-1 h-3 rounded-full bg-amber-400 flex-shrink-0" />
          {renderInline(line.slice(4))}
        </h5>
      )
    } else if (line.startsWith('## ')) {
      elements.push(
        <h4 key={key++} className="text-xs font-semibold text-foreground mt-4 mb-2 first:mt-0 flex items-center gap-1.5">
          <div className="w-1.5 h-3.5 rounded-full bg-amber-500 flex-shrink-0" />
          {renderInline(line.slice(3))}
        </h4>
      )
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      elements.push(
        <li key={key++} className="text-xs text-foreground/90 leading-relaxed ml-4 list-disc marker:text-amber-400">
          {renderInline(line.slice(2))}
        </li>
      )
    } else if (/^\d+\.\s/.test(line)) {
      elements.push(
        <li key={key++} className="text-xs text-foreground/90 leading-relaxed ml-4 list-decimal marker:text-amber-400">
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

export function VideoAISummaryPanel({ videoId }: { videoId: string }) {
  const { t } = useT()
  const {
    videoAiPanelSummary,
    setVideoAiPanelSummary,
    videoAiPanelLoading,
    setVideoAiPanelLoading,
    showVideoAiPanel,
    setShowVideoAiPanel,
  } = useAppStore()

  const [error, setError] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState(false)

  const cachedSummary = videoAiPanelSummary[videoId]
  const isLoading = videoAiPanelLoading === videoId

  const handleGenerate = async () => {
    setError(null)
    try {
      setVideoAiPanelLoading(videoId)
      const data = await apiFetch(`/api/videos/${videoId}/video-ai-summary`, {
        method: 'POST',
      })
      if (data.error) throw new Error(data.error)
      setVideoAiPanelSummary(videoId, data.summary)
    } catch (err) {
      console.error('Video AI summary error:', err)
      setError(err instanceof Error ? err.message : t('videoAi.error'))
    } finally {
      setVideoAiPanelLoading(null)
    }
  }

  const handleRegenerate = () => {
    setVideoAiPanelSummary(videoId, '')
    setError(null)
    handleGenerate()
  }

  const handleClose = () => {
    setShowVideoAiPanel(false)
    setCollapsed(false)
  }

  return (
    <AnimatePresence>
      {showVideoAiPanel && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          className="overflow-hidden"
        >
          <div className="rounded-xl border border-amber-200/60 dark:border-amber-700/30 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/60 dark:from-amber-950/15 dark:via-slate-950/40 dark:to-orange-950/15 backdrop-blur-sm shadow-sm">
            {/* Header */}
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-amber-200/50 dark:border-amber-800/20">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center flex-shrink-0">
                  <BrainCircuit className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="text-xs font-semibold text-foreground">{t('videoAi.panelTitle')}</span>
                {cachedSummary && !isLoading && (
                  <Badge variant="secondary" className="h-4 px-1.5 text-[10px] bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-0">
                    {t('videoAi.badge')}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-0.5">
                {cachedSummary && !isLoading && (
                  <button
                    onClick={handleRegenerate}
                    className="p-1.5 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                    title={t('videoAi.regenerate')}
                  >
                    <RotateCcw className="w-3 h-3 text-amber-600" />
                  </button>
                )}
                {cachedSummary && !isLoading && (
                  <button
                    onClick={() => setCollapsed(!collapsed)}
                    className="p-1.5 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                    title={collapsed ? t('videoAi.expand') : t('videoAi.collapse')}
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
                  className="p-1.5 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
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
                    <div className="flex flex-col items-center justify-center py-8 gap-3">
                      <div className="relative">
                        <Loader2 className="w-7 h-7 text-amber-500 animate-spin" />
                        <BrainCircuit className="w-3.5 h-3.5 text-amber-300 absolute -top-1 -right-1 animate-pulse" />
                      </div>
                      <p className="text-xs text-muted-foreground font-medium">{t('videoAi.analyzing')}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <FileText className="w-3 h-3 text-amber-400" />
                        <span className="text-[10px] text-amber-600 dark:text-amber-400">{t('videoAi.processing')}</span>
                      </div>
                    </div>
                  ) : error ? (
                    <div className="text-center py-5">
                      <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-red-50 dark:bg-red-950/20 flex items-center justify-center">
                        <X className="w-5 h-5 text-red-400" />
                      </div>
                      <p className="text-xs text-red-500 mb-3 max-w-[260px] mx-auto">{error}</p>
                      <button
                        onClick={handleGenerate}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/50 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {t('videoAi.retry')}
                      </button>
                    </div>
                  ) : cachedSummary ? (
                    <ScrollArea className="max-h-[50vh]">
                      <div className="space-y-0.5 pr-2">
                        {renderMarkdown(cachedSummary)}
                      </div>
                    </ScrollArea>
                  ) : (
                    <div className="text-center py-6">
                      <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 flex items-center justify-center">
                        <BrainCircuit className="w-6 h-6 text-amber-500" />
                      </div>
                      <p className="text-xs text-muted-foreground mb-1 max-w-[260px] mx-auto font-medium">
                        {t('videoAi.panelDesc')}
                      </p>
                      <div className="flex items-center justify-center gap-3 mb-4 mt-2">
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <FileText className="w-3 h-3 text-amber-400" />
                          <span>{t('videoAi.featureTitle')}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Clock className="w-3 h-3 text-amber-400" />
                          <span>{t('videoAi.featureAnnotations')}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Tag className="w-3 h-3 text-amber-400" />
                          <span>{t('videoAi.featureThemes')}</span>
                        </div>
                      </div>
                      <button
                        onClick={handleGenerate}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-all',
                          'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
                          'shadow-md shadow-amber-500/20 hover:shadow-amber-500/40 hover:scale-[1.02]',
                          'active:scale-[0.98]'
                        )}
                      >
                        <BrainCircuit className="w-3.5 h-3.5" />
                        {t('videoAi.generateSummary')}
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