'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Settings, X, Check, Loader2, Sparkles, Cpu, Globe, Zap, ChevronDown } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

export function AISettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const { aiSettings, setAiSettings } = useAppStore()

  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [showAdvanced, setShowAdvanced] = useState(false)

  const handleTest = useCallback(async () => {
    if (testing) return
    setTesting(true)
    setTestResult(null)
    try {
      const data = await apiFetch('/api/ai/test', {
        method: 'POST',
        body: JSON.stringify(aiSettings),
      })
      setTestResult({ ok: true, message: data.message || t('aiSettings.testSuccess') })
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : t('aiSettings.testFailed'),
      })
    } finally {
      setTesting(false)
    }
  }, [testing, aiSettings, t])

  if (!open) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.15 }}
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/50 w-full max-w-lg mx-4 overflow-hidden max-h-[90vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 pb-0 flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">{t('aiSettings.title')}</h2>
                <p className="text-[11px] text-muted-foreground">{t('aiSettings.desc')}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 overflow-y-auto flex-1">
            {/* Provider selector */}
            <div>
              <label className="text-xs font-medium text-foreground mb-2 block">{t('aiSettings.provider')}</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setAiSettings({ provider: 'ollama' })}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center',
                    aiSettings.provider === 'ollama'
                      ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20'
                      : 'border-transparent bg-muted/50 hover:bg-muted'
                  )}
                >
                  <Cpu className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <span className="text-[11px] font-medium">{t('aiSettings.ollama')}</span>
                </button>
                <button
                  onClick={() => setAiSettings({ provider: 'openai-compatible' })}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center',
                    aiSettings.provider === 'openai-compatible'
                      ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20'
                      : 'border-transparent bg-muted/50 hover:bg-muted'
                  )}
                >
                  <Globe className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <span className="text-[11px] font-medium">{t('aiSettings.openaiCompat')}</span>
                </button>
                <button
                  onClick={() => setAiSettings({ provider: 'builtin' })}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center',
                    aiSettings.provider === 'builtin'
                      ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20'
                      : 'border-transparent bg-muted/50 hover:bg-muted'
                  )}
                >
                  <Zap className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <span className="text-[11px] font-medium">{t('aiSettings.builtin')}</span>
                </button>
              </div>
            </div>

            {/* Ollama settings */}
            {aiSettings.provider === 'ollama' && (
              <div className="space-y-3 p-3 rounded-xl bg-muted/30 border border-slate-100 dark:border-slate-800/50">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {t('aiSettings.ollamaHelp')}
                </p>
                <div>
                  <label className="text-xs font-medium text-foreground mb-1.5 block">{t('aiSettings.ollamaUrl')}</label>
                  <input
                    type="text"
                    value={aiSettings.ollamaUrl}
                    onChange={(e) => setAiSettings({ ollamaUrl: e.target.value })}
                    placeholder="http://localhost:11434"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground mb-1.5 block">{t('aiSettings.model')}</label>
                  <input
                    type="text"
                    value={aiSettings.model}
                    onChange={(e) => setAiSettings({ model: e.target.value })}
                    placeholder="llama3.1"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">{t('aiSettings.modelHint')}</p>
                </div>
              </div>
            )}

            {/* OpenAI-compatible settings */}
            {aiSettings.provider === 'openai-compatible' && (
              <div className="space-y-3 p-3 rounded-xl bg-muted/30 border border-slate-100 dark:border-slate-800/50">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {t('aiSettings.openaiCompatHelp')}
                </p>
                <div>
                  <label className="text-xs font-medium text-foreground mb-1.5 block">{t('aiSettings.endpoint')}</label>
                  <input
                    type="text"
                    value={aiSettings.customEndpoint}
                    onChange={(e) => setAiSettings({ customEndpoint: e.target.value })}
                    placeholder="http://localhost:1234"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground mb-1.5 block">{t('aiSettings.model')}</label>
                  <input
                    type="text"
                    value={aiSettings.model}
                    onChange={(e) => setAiSettings({ model: e.target.value })}
                    placeholder="default"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground mb-1.5 block">{t('aiSettings.apiKey')}</label>
                  <input
                    type="password"
                    value={aiSettings.apiKey}
                    onChange={(e) => setAiSettings({ apiKey: e.target.value })}
                    placeholder={t('aiSettings.apiKeyPlaceholder')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
                  />
                </div>
              </div>
            )}

            {/* Built-in info */}
            {aiSettings.provider === 'builtin' && (
              <div className="p-3 rounded-xl bg-muted/30 border border-slate-100 dark:border-slate-800/50">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {t('aiSettings.builtinHelp')}
                </p>
              </div>
            )}

            {/* Advanced: System Prompt */}
            <div>
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", showAdvanced && "rotate-180")} />
                {t('aiSettings.advanced')}
              </button>
              <AnimatePresence>
                {showAdvanced && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden mt-2"
                  >
                    <label className="text-xs font-medium text-foreground mb-1.5 block">{t('aiSettings.systemPrompt')}</label>
                    <textarea
                      value={aiSettings.systemPrompt}
                      onChange={(e) => setAiSettings({ systemPrompt: e.target.value })}
                      placeholder={t('aiSettings.systemPromptPlaceholder')}
                      rows={3}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all resize-none"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Test connection */}
            {aiSettings.provider !== 'builtin' && (
              <div className="space-y-2">
                <button
                  onClick={handleTest}
                  disabled={testing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-muted transition-colors disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  {testing ? t('aiSettings.testing') : t('aiSettings.testConnection')}
                </button>

                <AnimatePresence>
                  {testResult && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className={cn(
                        'p-3 rounded-xl text-xs',
                        testResult.ok
                          ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800/30'
                          : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/30'
                      )}
                    >
                      {testResult.message}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800/50 flex justify-end flex-shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-medium hover:bg-violet-700 transition-colors"
            >
              {t('common.close')}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

/* Small trigger button for the AI settings */
export function AISettingsButton({ onClick }: { onClick: () => void }) {
  const t = useT()
  const { aiSettings } = useAppStore()

  const label = aiSettings.provider === 'ollama'
    ? t('aiSettings.ollama')
    : aiSettings.provider === 'openai-compatible'
    ? t('aiSettings.openaiCompat')
    : t('aiSettings.builtin')

  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 p-2 rounded-lg text-muted-foreground hover:text-violet-600 dark:hover:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors"
      title={`${t('aiSettings.title')} — ${label} (${aiSettings.model || 'default'})`}
    >
      <Settings className="w-3.5 h-3.5" />
    </button>
  )
}