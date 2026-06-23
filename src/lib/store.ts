import { create } from 'zustand'

export type AppView = 'dashboard' | 'annotate' | 'profile'

interface AppState {
  currentView: AppView
  selectedVideoId: string | null
  currentUserId: string | null
  sidebarOpen: boolean

  setView: (view: AppView) => void
  selectVideo: (videoId: string | null) => void
  setCurrentUser: (userId: string) => void
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
}

export const useAppStore = create<AppState>((set) => ({
  currentView: 'dashboard',
  selectedVideoId: null,
  currentUserId: null,
  sidebarOpen: false,

  setView: (view) => set({ currentView: view }),
  selectVideo: (videoId) =>
    set({ selectedVideoId: videoId, currentView: 'annotate' }),
  setCurrentUser: (userId) => set({ currentUserId: userId }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
}))