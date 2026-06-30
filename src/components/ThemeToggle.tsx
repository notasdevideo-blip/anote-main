'use client'

import { useEffect, useCallback, useState } from 'react'
import { motion } from 'framer-motion'
import { Sun, Moon, Monitor } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { useT } from '@/i18n'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

const themeOrder: Array<'light' | 'dark' | 'system'> = ['light', 'dark', 'system']

function applyThemeToDOM(theme: 'light' | 'dark' | 'system') {
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else if (theme === 'light') {
    root.classList.remove('dark')
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.classList.toggle('dark', prefersDark)
  }
}

const themeIcons: Record<'light' | 'dark' | 'system', typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
}

export function ThemeToggle() {
  const { theme, setTheme } = useAppStore()
  const { t } = useT()
  const [rotating, setRotating] = useState(false)

  const applyTheme = useCallback(() => {
    applyThemeToDOM(theme)
  }, [theme])

  // Hydrate store from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('annotube_theme') as 'light' | 'dark' | 'system' | null
    if (stored && stored !== theme) setTheme(stored)
  }, [])

  // Apply theme on mount and when theme changes
  useEffect(() => {
    applyTheme()
  }, [applyTheme])

  // Listen for system theme changes when in 'system' mode
  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)')

    const handleChange = () => {
      if (theme === 'system') {
        applyThemeToDOM('system')
      }
    }

    mql.addEventListener('change', handleChange)
    return () => mql.removeEventListener('change', handleChange)
  }, [theme])

  const handleClick = () => {
    setRotating(true)
    const currentIndex = themeOrder.indexOf(theme)
    const nextTheme = themeOrder[(currentIndex + 1) % themeOrder.length]
    setTheme(nextTheme)

    setTimeout(() => setRotating(false), 300)
  }

  const Icon = themeIcons[theme]

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={handleClick}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
          aria-label={t('theme.toggleTheme')}
        >
          <motion.span
            animate={{ rotate: rotating ? 180 : 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="flex items-center justify-center"
          >
            <Icon className="h-[18px] w-[18px]" />
          </motion.span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4}>
        {t('theme.toggleTheme')}
      </TooltipContent>
    </Tooltip>
  )
}