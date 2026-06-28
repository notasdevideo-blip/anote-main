'use client'

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Globe, ChevronDown } from 'lucide-react'
import { useI18nStore, localeLabels, localeFlags, type Locale } from '@/i18n'
import { cn } from '@/lib/utils'

const locales: Locale[] = ['en', 'pt']

export function LanguageSwitcher() {
  const { locale, setLocale } = useI18nStore()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          'flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-all duration-200',
          open
            ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300'
            : 'text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30'
        )}
        aria-label="Switch language"
      >
        <Globe className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{localeLabels[locale]}</span>
        <ChevronDown className={cn('w-3 h-3 transition-transform duration-200', open && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-1.5 w-40 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-lg shadow-black/5 dark:shadow-black/20 overflow-hidden z-50"
          >
            {locales.map((l) => (
              <button
                key={l}
                onClick={() => {
                  setLocale(l)
                  setOpen(false)
                }}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors',
                  locale === l
                    ? 'bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-violet-50/50 dark:hover:bg-violet-950/20'
                )}
              >
                <span className="text-base leading-none">{localeFlags[l]}</span>
                <span>{localeLabels[l]}</span>
                {locale === l && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-500" />
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}