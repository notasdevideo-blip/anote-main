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
  video?: { id: string; title: string; youtubeId: string }
}

export interface UserProfile {
  id: string
  email: string
  name: string
  bio: string
  avatar: string
  createdAt: string
  updatedAt: string
  _count: { videos: number; annotations: number }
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

  currentVideo: VideoWithCounts | null
  setCurrentVideo: (video: VideoWithCounts | null) => void

  currentAnnotations: Annotation[]
  setCurrentAnnotations: (annotations: Annotation[]) => void

  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  view: 'dashboard',
  setView: (view) => set({ view }),

  userId: null,
  setUserId: (userId) => set({ userId }),

  user: null,
  setUser: (user) => set({ user }),

  videos: [],
  setVideos: (videos) => set({ videos }),

  currentVideo: null,
  setCurrentVideo: (currentVideo) => set({ currentVideo }),

  currentAnnotations: [],
  setCurrentAnnotations: (currentAnnotations) => set({ currentAnnotations }),

  sidebarOpen: true,
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
}))