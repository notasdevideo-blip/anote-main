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
  category: string
  timestamp: number
  videoId: string
  userId: string
  createdAt: string
  updatedAt: string
  video?: { id: string; title: string; youtubeId: string }
  _count?: { comments: number }
}

export interface Comment {
  id: string
  content: string
  annotationId: string
  userId: string
  createdAt: string
  updatedAt: string
  user?: { id: string; name: string }
}

export interface VideoShare {
  id: string
  token: string
  videoId: string
  ownerId: string
  sharedWithEmail: string
  permission: 'view' | 'edit'
  isActive: boolean
  createdAt: string
  video?: { id: string; title: string; youtubeId: string; thumbnailUrl: string }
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

  comments: Record<string, Comment[]>
  setComments: (annotationId: string, comments: Comment[]) => void
  addComment: (annotationId: string, comment: Comment) => void
  removeComment: (annotationId: string, commentId: string) => void

  shares: VideoShare[]
  setShares: (shares: VideoShare[]) => void
  addShare: (share: VideoShare) => void
  removeShare: (shareId: string) => void
  updateSharePermission: (shareId: string, permission: 'view' | 'edit') => void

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

  comments: {},
  setComments: (annotationId, comments) =>
    set((state) => ({ comments: { ...state.comments, [annotationId]: comments } })),
  addComment: (annotationId, comment) =>
    set((state) => ({
      comments: {
        ...state.comments,
        [annotationId]: [...(state.comments[annotationId] || []), comment],
      },
    })),
  removeComment: (annotationId, commentId) =>
    set((state) => ({
      comments: {
        ...state.comments,
        [annotationId]: (state.comments[annotationId] || []).filter((c) => c.id !== commentId),
      },
    })),

  shares: [],
  setShares: (shares) => set({ shares }),
  addShare: (share) => set((state) => ({ shares: [...state.shares, share] })),
  removeShare: (shareId) =>
    set((state) => ({ shares: state.shares.filter((s) => s.id !== shareId) })),
  updateSharePermission: (shareId, permission) =>
    set((state) => ({
      shares: state.shares.map((s) => (s.id === shareId ? { ...s, permission } : s)),
    })),

  sidebarOpen: true,
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
}))