'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  PenLine,
  User,
  PlayCircle,
  Users,
  Menu,
  X,
} from 'lucide-react'
import { useAppStore, type View } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

interface LayoutProps {
  children: React.ReactNode
}

const navItems: { view: View; label: string; icon: React.ReactNode }[] = [
  { view: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { view: 'annotate', label: 'New Annotation', icon: <PenLine className="w-4 h-4" /> },
  { view: 'workspace', label: 'Workspaces', icon: <Users className="w-4 h-4" /> },
  { view: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
]

export function Layout({ children }: LayoutProps) {
  const { view, setView, currentWorkspace } = useAppStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleNav = (v: View) => {
    setView(v)
    setMobileMenuOpen(false)
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10">

      {/* ─── Top navigation bar ─── */}
      <header className="sticky top-0 z-50 w-full border-b border-violet-100/60 dark:border-violet-800/15 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-screen-2xl mx-auto flex items-center h-14 px-4 md:px-6 gap-2">

          {/* Logo */}
          <button
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 mr-2 shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-md shadow-violet-500/20">
              <PlayCircle className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="text-sm font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent hidden sm:inline">
              Annotube
            </span>
          </button>

          {/* Desktop nav pills */}
          <nav className="hidden md:flex items-center gap-1 flex-1" role="navigation" aria-label="Main navigation">
            {navItems.map((item) => (
              <button
                key={item.view}
                onClick={() => handleNav(item.view)}
                className={cn(
                  'relative inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all duration-200',
                  view === item.view
                    ? 'text-violet-700 dark:text-violet-300'
                    : 'text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30'
                )}
              >
                {item.icon}
                <span>{item.label}</span>
                {view === item.view && (
                  <motion.div
                    layoutId="active-nav-top"
                    className="absolute inset-0 rounded-lg bg-violet-100 dark:bg-violet-900/30 -z-10"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Page title (desktop) */}
          <div className="hidden md:block ml-auto">
            <h2 className="text-xs font-medium text-muted-foreground capitalize">
              {view === 'workspace' && currentWorkspace ? currentWorkspace.name : view}
            </h2>
          </div>

          {/* Mobile menu toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden ml-auto p-2 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5 text-foreground" />
            ) : (
              <Menu className="w-5 h-5 text-foreground" />
            )}
          </button>
        </div>

        {/* Mobile dropdown menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden border-t border-violet-100/60 dark:border-violet-800/15 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl"
            >
              <nav className="px-3 py-2 space-y-1" role="navigation" aria-label="Mobile navigation">
                {navItems.map((item) => (
                  <button
                    key={item.view}
                    onClick={() => handleNav(item.view)}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                      view === item.view
                        ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                    )}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ─── Page content ─── */}
      <main className="flex-1 min-h-0">
        <div className="p-4 md:p-8 max-w-screen-2xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}