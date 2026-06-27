'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  PenLine,
  User,
  PlayCircle,
  Users,
  Menu,
  X,
  LogOut,
  Settings,
  ChevronDown,
} from 'lucide-react'
import { useAppStore, type View } from '@/store/useAppStore'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'

interface LayoutProps {
  children: React.ReactNode
}

const navViews: View[] = ['dashboard', 'annotate', 'workspace']
const navIcons: Record<View, React.ReactNode> = {
  dashboard: <LayoutDashboard className="w-4 h-4" />,
  annotate: <PenLine className="w-4 h-4" />,
  workspace: <Users className="w-4 h-4" />,
  profile: <Settings className="w-4 h-4" />,
}
const navKeys: Record<View, string> = {
  dashboard: 'nav.dashboard',
  annotate: 'nav.newAnnotation',
  workspace: 'nav.workspaces',
  profile: 'nav.profile',
}

export function Layout({ children }: LayoutProps) {
  const { view, setView, currentWorkspace, user } = useAppStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const { t } = useT()

  const navItems = useMemo(
    () => navViews.map((v) => ({ view: v, label: t(navKeys[v]), icon: navIcons[v] })),
    [t]
  )

  // Close user menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    if (userMenuOpen) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [userMenuOpen])

  const handleSignOut = () => {
    localStorage.removeItem('annotube_user_id')
    window.location.reload()
  }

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
          <nav className="hidden md:flex items-center gap-1 flex-1" role="navigation" aria-label={t('layout.mainNav')}>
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

          {/* Right section (desktop) */}
          <div className="hidden md:flex items-center gap-2 ml-auto" ref={userMenuRef}>
            <LanguageSwitcher />
            <h2 className="text-xs font-medium text-muted-foreground capitalize mr-1">
              {view === 'workspace' && currentWorkspace ? currentWorkspace.name : view}
            </h2>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className={cn(
                'relative flex items-center gap-2 pl-2.5 pr-2 py-1 rounded-xl text-sm font-medium transition-all duration-200',
                userMenuOpen
                  ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300'
                  : 'text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30'
              )}
              aria-label={t('layout.userMenu')}
              aria-expanded={userMenuOpen}
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm shadow-violet-500/20">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full rounded-lg object-cover" />
                ) : (
                  <User className="w-3.5 h-3.5 text-white" />
                )}
              </div>
              <span className="max-w-[120px] truncate hidden lg:inline">{user?.name}</span>
              <ChevronDown className={cn('w-3.5 h-3.5 transition-transform duration-200', userMenuOpen && 'rotate-180')} />
            </button>

            {/* Dropdown */}
            <AnimatePresence>
              {userMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-4 md:right-6 top-[52px] w-52 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-lg shadow-black/5 dark:shadow-black/20 overflow-hidden z-50"
                >
                  {/* User info header */}
                  <div className="px-3 py-2.5 border-b border-violet-50 dark:border-violet-800/20">
                    <p className="text-sm font-semibold text-foreground truncate">{user?.name}</p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{user?.email}</p>
                  </div>
                  <div className="p-1">
                    <button
                      onClick={() => { handleNav('profile'); setUserMenuOpen(false) }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors"
                    >
                      <Settings className="w-4 h-4" />
                      {t('nav.profile')}
                    </button>
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      {t('nav.signOut')}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Mobile menu toggle (with avatar) */}
          <div className="md:hidden ml-auto flex items-center gap-1.5">
            <LanguageSwitcher />
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors"
              aria-label={t('layout.toggleMenu')}
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm shadow-violet-500/20">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full rounded-lg object-cover" />
                ) : (
                  <User className="w-3.5 h-3.5 text-white" />
                )}
              </div>
              {mobileMenuOpen ? (
                <X className="w-5 h-5 text-foreground" />
              ) : (
                <Menu className="w-5 h-5 text-foreground" />
              )}
            </button>
          </div>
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
              {/* Mobile user info */}
              <div className="px-3 pt-3 pb-2 border-b border-violet-100/60 dark:border-violet-800/15 mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm shadow-violet-500/20">
                    {user?.avatar ? (
                      <img src={user.avatar} alt={user.name} className="w-full h-full rounded-xl object-cover" />
                    ) : (
                      <User className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">{user?.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                  </div>
                </div>
              </div>

              <nav className="px-3 pb-2 space-y-1" role="navigation" aria-label={t('layout.mobileNav')}>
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
                <button
                  onClick={() => handleNav('profile')}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                    view === 'profile'
                      ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  )}
                >
                  <Settings className="w-4 h-4" />
                  {t('nav.profile')}
                </button>
              </nav>
              <div className="px-3 pb-3 border-t border-violet-100/60 dark:border-violet-800/15 pt-2">
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  {t('nav.signOut')}
                </button>
              </div>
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