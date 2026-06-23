import { create } from 'zustand'

export type View = 'dashboard' | 'annotate' | 'profile'

export interface VideoWithCounts {
  id: string
  youtubeUrl: string
  youtubeId: string
  title: string
  thumbnailUrl: string
  userId: string
  createdAt: string
  updatedAt: string
  _count: { annotations: number }
  annotations?: Annotation[]
}

export interface Annotation {
  id: string
  content: string
  timestamp: number
  videoId: string
  userId: string
  createdAt: string
  updatedAt: string
}

export interface UserProfile {
  id: string
  email: string
  name: string
  bio: string
  avatar: string
  createdAt: string
  updatedAt: string
  _count?: { videos: number; annotations: number }
}

interface AppState {
  view: View
  setView: (view: View) => void

  userId: string | null
  setUserId: (id: string) => void

  user: UserProfile | null
  setUser: (user: UserProfile) => void

  videos: VideoWithCounts[]
  setVideos: (videos: VideoWithCounts[]) => void

  currentVideo: (VideoWithCounts & { annotations: Annotation[] }) | null
  setCurrentVideo: (video: (VideoWithCounts & { annotations: Annotation[] }) | null) => void

  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  view: 'dashboard',
  setView: (view) => set({ view }),

  userId: null,
  setUserId: (id) => set({ userId: id }),

  user: null,
  setUser: (user) => set({ user }),

  videos: [],
  setVideos: (videos) => set({ videos }),

  currentVideo: null,
  setCurrentVideo: (video) => set({ currentVideo: video }),

  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}))