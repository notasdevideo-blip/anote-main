'use client'

import { cn } from '@/lib/utils'
import { useAppStore, View } from '@/lib/store'
import { motion } from 'framer-motion'
import {
  Home,
  PlusCircle,
  User,
  Video,
  BookOpen,
  LogOut,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import type { UserProfile } from '@/lib/types'

interface SidebarProps {
  profile: UserProfile | null
  onLogout: () => void
}

const navItems: { view: View; label: string; icon: React.ReactNode }[] = [
  { view: 'dashboard', label: 'Dashboard', icon: <Home className="h-5 w-5" /> },
  { view: 'annotate', label: 'New Annotation', icon: <PlusCircle className="h-5 w-5" /> },
  { view: 'profile', label: 'Profile', icon: <User className="h-5 w-5" /> },
]

export function Sidebar({ profile, onLogout }: SidebarProps) {
  const { currentView, setView } = useAppStore()

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-violet-200 bg-gradient-to-b from-violet-950 to-indigo-950 text-white shrink-0">
      {/* Logo area */}
      <div className="flex items-center gap-3 px-6 py-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/20">
          <Video className="h-5 w-5 text-violet-300" />
        </div>
        <div>
          <h1 className="text-base font-bold tracking-tight text-white">Annotube</h1>
          <p className="text-[11px] text-violet-300/70">Video Annotations</p>
        </div>
      </div>

      <Separator className="bg-violet-800/30" />

      {/* Nav items */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active = currentView === item.view
          return (
            <button
              key={item.view}
              onClick={() => setView(item.view)}
              className={cn(
                'relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                active
                  ? 'bg-violet-500/20 text-violet-200 shadow-sm'
                  : 'text-violet-300/70 hover:bg-violet-500/10 hover:text-violet-200'
              )}
            >
              {active && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-lg bg-violet-500/20 border border-violet-400/20"
                  transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                />
              )}
              <span className="relative z-10">{item.icon}</span>
              <span className="relative z-10">{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Stats mini-section */}
      {profile && (
        <div className="px-4 pb-2">
          <div className="rounded-lg bg-violet-500/10 p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs text-violet-300/70">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Quick Stats</span>
            </div>
            <div className="flex gap-4">
              <div>
                <p className="text-lg font-bold text-white">{profile._count?.videos ?? 0}</p>
                <p className="text-[10px] text-violet-400/60">Videos</p>
              </div>
              <div>
                <p className="text-lg font-bold text-white">{profile._count?.annotations ?? 0}</p>
                <p className="text-[10px] text-violet-400/60">Notes</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <Separator className="bg-violet-800/30" />

      {/* User profile bottom */}
      <div className="flex items-center gap-3 px-4 py-4">
        <Avatar className="h-8 w-8 border border-violet-400/30">
          <AvatarImage src={profile?.avatarUrl ?? undefined} />
          <AvatarFallback className="bg-violet-600 text-xs text-white">
            {profile?.name?.charAt(0)?.toUpperCase() || 'U'}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-medium text-white">
            {profile?.name || 'Unnamed User'}
          </p>
          <p className="truncate text-[11px] text-violet-400/60">{profile?.email}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-violet-400/50 hover:text-white hover:bg-violet-500/20"
          onClick={onLogout}
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </aside>
  )
}