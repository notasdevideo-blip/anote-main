'use client'

import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  PenLine,
  User,
  PanelLeftClose,
  PanelLeft,
  PlayCircle,
  Users,
} from 'lucide-react'
import { useAppStore, type View } from '@/store/useAppStore'
import { useMediaQuery } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

interface LayoutProps {
  children: React.ReactNode
}

const navItems: { view: View; label: string; icon: React.ReactNode }[] = [
  { view: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
  { view: 'annotate', label: 'New Annotation', icon: <PenLine className="w-5 h-5" /> },
  { view: 'workspace', label: 'Workspaces', icon: <Users className="w-5 h-5" /> },
  { view: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> },
]

export function Layout({ children }: LayoutProps) {
  const { view, setView, sidebarOpen, setSidebarOpen, currentWorkspace } = useAppStore()
  const isMobile = useMediaQuery('(max-width: 768px)')

  useEffect(() => {
    if (isMobile) setSidebarOpen(false)
  }, [isMobile, setSidebarOpen])

  const handleNav = (v: View) => {
    setView(v)
    if (isMobile) setSidebarOpen(false)
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10">
      {/* Mobile overlay */}
      <AnimatePresence>
        {sidebarOpen && isMobile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed z-50 top-0 left-0 h-full w-72 flex flex-col border-r border-violet-100 dark:border-violet-800/20',
          'bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl',
          'transition-transform duration-300 ease-out',
          sidebarOpen || !isMobile ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 h-16 border-b border-violet-100 dark:border-violet-800/20 flex-shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <PlayCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
              Annotube
            </h1>
            <p className="text-[10px] text-muted-foreground -mt-0.5">Video Annotations</p>
          </div>
          {isMobile && (
            <button
              onClick={() => setSidebarOpen(false)}
              className="ml-auto p-1.5 rounded-lg hover:bg-muted transition-colors"
            >
              <PanelLeftClose className="w-4 h-4 text-muted-foreground" />
            </button>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" role="navigation" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.view}
              onClick={() => handleNav(item.view)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                view === item.view
                  ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )}
            >
              <span className={cn(
                'transition-colors duration-200',
                view === item.view ? 'text-violet-600 dark:text-violet-400' : ''
              )}>
                {item.icon}
              </span>
              {item.label}
              {view === item.view && (
                <motion.div
                  layoutId="active-nav"
                  className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-500"
                />
              )}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-violet-100 dark:border-violet-800/20 flex-shrink-0">
          <p className="text-[10px] text-muted-foreground text-center">
            Annotube &middot; annotate your world
          </p>
        </div>
      </aside>

      {/* Main content */}
      <main
        className={cn(
          'flex-1 min-h-screen transition-all duration-300',
          sidebarOpen && !isMobile ? 'ml-72' : 'ml-0'
        )}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-14 flex items-center gap-3 px-4 md:px-6 border-b border-violet-100/50 dark:border-violet-800/10 bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl">
          {!sidebarOpen && !isMobile && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-muted transition-colors"
              aria-label="Open sidebar"
            >
              <PanelLeft className="w-4 h-4 text-muted-foreground" />
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-muted transition-colors"
              aria-label="Open menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          <h2 className="text-sm font-semibold text-foreground capitalize">{view === 'workspace' && currentWorkspace ? currentWorkspace.name : view}</h2>
        </header>

        {/* Page content */}
        <div className="p-4 md:p-8 max-w-6xl mx-auto">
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