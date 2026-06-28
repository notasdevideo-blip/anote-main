import { create } from 'zustand'

export type View = 'dashboard' | 'annotate' | 'workspace'

export interface PlaylistVideoItem {
  id: string
  playlistId: string
  videoId: string
  sortOrder: number
  createdAt: string
  video: {
    id: string
    youtubeId: string
    youtubeUrl?: string
    title: string
    thumbnailUrl: string
    filePath?: string
    _count: { annotations: number }
  }
}

export interface Playlist {
  id: string
  name: string
  description: string
  userId: string
  createdAt: string
  updatedAt: string
  _count?: { items: number }
  items?: PlaylistVideoItem[]
}

export interface VideoWithCounts {
  id: string
  youtubeUrl: string
  youtubeId: string
  title: string
  thumbnailUrl: string
  filePath: string
  fileSize: number
  userId: string
  folderId: string | null
  createdAt: string
  updatedAt: string
  _count: { annotations: number }
  annotations?: Annotation[]
  progress?: { position: number; duration: number } | null
}

export interface Folder {
  id: string
  name: string
  color: string
  sortOrder: number
  coverImage: string
  parentId: string | null
  userId: string
  createdAt: string
  updatedAt: string
  _count: { videos: number }
}

export interface Annotation {
  id: string
  content: string
  category?: string
  timestamp: number
  endTime?: number | null
  videoId: string
  userId: string
  createdAt: string
  updatedAt: string
  video?: { id: string; title: string; youtubeId: string; filePath?: string }
  user?: { id: string; name: string }
  _count?: { comments: number }
  reactions?: Reaction[]
}

export interface Reaction {
  id: string
  emoji: string
  annotationId: string
  userId: string
  createdAt: string
  user?: { id: string; name: string }
}

export interface AppNotification {
  id: string
  userId: string
  type: string
  title: string
  body: string
  read: boolean
  link: string
  createdAt: string
}

export interface ActivityItem {
  id: string
  userId: string
  videoId?: string | null
  type: string
  title: string
  createdAt: string
  user?: { id: string; name: string }
  video?: { id: string; title: string; thumbnailUrl: string }
}

export interface Comment {
  id: string
  content: string
  annotationId: string
  userId: string
  parentId: string | null
  createdAt: string
  updatedAt: string
  user?: { id: string; name: string }
  replies?: Comment[]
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
  video?: { id: string; title: string; youtubeId: string; thumbnailUrl: string; filePath?: string }
}

export interface Workspace {
  id: string
  name: string
  description: string
  coverImage: string
  ownerId: string
  createdAt: string
  updatedAt: string
  _count?: { members: number; videos: number }
  owner?: { id: string; name: string; email: string }
  members?: WorkspaceMember[]
}

export interface WorkspaceMember {
  id: string
  workspaceId: string
  userId: string
  role: 'owner' | 'admin' | 'member'
  createdAt: string
  user?: { id: string; name: string; email: string }
}

export interface AnnotationPlaylistItem {
  id: string
  annotationPlaylistId: string
  annotationId: string
  sortOrder: number
  createdAt: string
  annotation: Annotation & {
    video: { id: string; youtubeId: string; youtubeUrl?: string; title: string; thumbnailUrl: string }
    user: { id: string; name: string }
  }
}

export interface AnnotationPlaylist {
  id: string
  name: string
  description: string
  userId: string
  createdAt: string
  updatedAt: string
  _count?: { items: number }
  items?: AnnotationPlaylistItem[]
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

export type SortOption = 'newest' | 'oldest' | 'titleAsc' | 'titleDesc' | 'mostAnnotations' | 'leastAnnotations'

interface AppState {
  view: View
  setView: (view: View) => void

  userId: string | null
  setUserId: (id: string) => void

  user: UserProfile | null
  setUser: (user: UserProfile) => void

  videos: VideoWithCounts[]
  setVideos: (videos: VideoWithCounts[]) => void
  updateVideoFolder: (videoId: string, folderId: string | null) => void

  folders: Folder[]
  setFolders: (folders: Folder[]) => void
  addFolder: (folder: Folder) => void
  updateFolder: (id: string, data: Partial<Folder>) => void
  removeFolder: (id: string) => void

  currentVideo: VideoWithCounts | null
  setCurrentVideo: (video: VideoWithCounts | null) => void

  currentAnnotations: Annotation[]
  setCurrentAnnotations: (annotations: Annotation[]) => void

  sharedVideoPermission: 'view' | 'edit' | null
  setSharedVideoPermission: (perm: 'view' | 'edit' | null) => void

  comments: Record<string, Comment[]>
  setComments: (annotationId: string, comments: Comment[]) => void
  addComment: (annotationId: string, comment: Comment) => void
  removeComment: (annotationId: string, commentId: string) => void

  shares: VideoShare[]
  setShares: (shares: VideoShare[]) => void
  addShare: (share: VideoShare) => void
  removeShare: (shareId: string) => void
  updateSharePermission: (shareId: string, permission: 'view' | 'edit') => void

  workspaces: Workspace[]
  setWorkspaces: (workspaces: Workspace[]) => void
  addWorkspace: (workspace: Workspace) => void
  updateWorkspace: (id: string, data: Partial<Workspace>) => void
  removeWorkspace: (id: string) => void
  currentWorkspace: Workspace | null
  setCurrentWorkspace: (workspace: Workspace | null) => void
  workspaceVideos: VideoWithCounts[]
  setWorkspaceVideos: (videos: VideoWithCounts[]) => void

  annotationPlaylists: AnnotationPlaylist[]
  setAnnotationPlaylists: (playlists: AnnotationPlaylist[]) => void
  addAnnotationPlaylist: (playlist: AnnotationPlaylist) => void
  updateAnnotationPlaylist: (id: string, data: Partial<AnnotationPlaylist>) => void
  removeAnnotationPlaylist: (id: string) => void
  currentAnnotationPlaylist: AnnotationPlaylist | null
  setCurrentAnnotationPlaylist: (playlist: AnnotationPlaylist | null) => void
  annotationPlaylistIndex: number
  setAnnotationPlaylistIndex: (index: number) => void

  playlists: Playlist[]
  setPlaylists: (playlists: Playlist[]) => void
  addPlaylist: (playlist: Playlist) => void
  updatePlaylist: (id: string, data: Partial<Playlist>) => void
  removePlaylist: (id: string) => void
  currentPlaylist: Playlist | null
  setCurrentPlaylist: (playlist: Playlist | null) => void
  playlistVideoIndex: number
  setPlaylistVideoIndex: (index: number) => void

  annotationUserFilter: string | null
  setAnnotationUserFilter: (userId: string | null) => void

  sidebarOpen: boolean
  addToPlaylistAnnotationId: string | null
  setAddToPlaylistAnnotationId: (id: string | null) => void
  setSidebarOpen: (open: boolean) => void

  // --- NEW STATE FOR 15 FEATURES ---

  // Feature 1: Video progress
  videoProgress: Record<string, { position: number; duration: number }>
  setVideoProgress: (videoId: string, position: number, duration: number) => void

  // Feature 2: Annotation search filter
  annotationSearch: string
  setAnnotationSearch: (search: string) => void
  annotationCategoryFilter: string | null
  setAnnotationCategoryFilter: (category: string | null) => void

  // Feature 3: Bulk selection
  selectedVideoIds: Set<string>
  toggleVideoSelection: (id: string) => void
  selectAllVideos: (ids: string[]) => void
  deselectAllVideos: () => void

  // Feature 7: Video sorting
  sortBy: SortOption
  setSortBy: (sort: SortOption) => void

  // Feature 5: Notifications
  notifications: AppNotification[]
  setNotifications: (notifications: AppNotification[]) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  unreadCount: number
  setUnreadCount: (count: number) => void
  showNotifications: boolean
  setShowNotifications: (show: boolean) => void

  // Feature 6: Activity feed
  activities: ActivityItem[]
  setActivities: (activities: ActivityItem[]) => void

  // Feature 12: Keyboard shortcuts panel
  showShortcuts: boolean
  setShowShortcuts: (show: boolean) => void

  // Feature 13: Theme
  theme: 'light' | 'dark' | 'system'
  setTheme: (theme: 'light' | 'dark' | 'system') => void

  // Feature 14: Onboarding
  showOnboarding: boolean
  setShowOnboarding: (show: boolean) => void
  onboardingStep: number
  setOnboardingStep: (step: number) => void

  // Feature 10: AI summary
  aiSummary: Record<string, string>
  setAiSummary: (videoId: string, summary: string) => void
  aiSummaryLoading: string | null
  setAiSummaryLoading: (videoId: string | null) => void

  // Video summary (transcript-based)
  videoSummary: Record<string, string>
  setVideoSummary: (videoId: string, summary: string) => void
  videoSummaryLoading: string | null
  setVideoSummaryLoading: (videoId: string | null) => void

  // AI Summary Panel (next to video, built-in InvokeLLM)
  aiPanelSummary: Record<string, string>
  setAiPanelSummary: (videoId: string, summary: string) => void
  aiPanelLoading: string | null
  setAiPanelLoading: (videoId: string | null) => void
  showAiPanel: boolean
  setShowAiPanel: (show: boolean) => void

  // Video AI Summary Panel (enhanced, built-in InvokeLLM)
  videoAiPanelSummary: Record<string, string>
  setVideoAiPanelSummary: (videoId: string, summary: string) => void
  videoAiPanelLoading: string | null
  setVideoAiPanelLoading: (videoId: string | null) => void
  showVideoAiPanel: boolean
  setShowVideoAiPanel: (show: boolean) => void

  // AI settings (Ollama / OpenAI-compatible)
  aiSettings: {
    provider: 'ollama' | 'openai-compatible' | 'builtin'
    ollamaUrl: string
    model: string
    systemPrompt: string
    customEndpoint: string
    apiKey: string
  }
  setAiSettings: (settings: Partial<AppState['aiSettings']>) => void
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
  updateVideoFolder: (videoId, folderId) =>
    set((state) => ({
      videos: state.videos.map((v) =>
        v.id === videoId ? { ...v, folderId } : v
      ),
    })),

  folders: [],
  setFolders: (folders) => set({ folders }),
  addFolder: (folder) =>
    set((state) => ({ folders: [...state.folders, folder] })),
  updateFolder: (id, data) =>
    set((state) => ({
      folders: state.folders.map((f) =>
        f.id === id ? { ...f, ...data } : f
      ),
    })),
  removeFolder: (id) =>
    set((state) => ({
      folders: state.folders.filter((f) => f.id !== id),
      videos: state.videos.map((v) =>
        v.folderId === id ? { ...v, folderId: null } : v
      ),
    })),

  currentVideo: null,
  setCurrentVideo: (currentVideo) => set({ currentVideo }),

  currentAnnotations: [],
  setCurrentAnnotations: (currentAnnotations) => set({ currentAnnotations }),

  sharedVideoPermission: null,
  setSharedVideoPermission: (sharedVideoPermission) => set({ sharedVideoPermission }),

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

  workspaces: [],
  setWorkspaces: (workspaces) => set({ workspaces }),
  addWorkspace: (workspace) =>
    set((state) => ({ workspaces: [workspace, ...state.workspaces] })),
  updateWorkspace: (id, data) =>
    set((state) => ({
      workspaces: state.workspaces.map((w) => (w.id === id ? { ...w, ...data } : w)),
      currentWorkspace: state.currentWorkspace?.id === id
        ? { ...state.currentWorkspace, ...data }
        : state.currentWorkspace,
    })),
  removeWorkspace: (id) =>
    set((state) => ({
      workspaces: state.workspaces.filter((w) => w.id !== id),
      currentWorkspace: state.currentWorkspace?.id === id ? null : state.currentWorkspace,
    })),
  currentWorkspace: null,
  setCurrentWorkspace: (workspace) => set({ currentWorkspace: workspace }),
  workspaceVideos: [],
  setWorkspaceVideos: (videos) => set({ workspaceVideos: videos }),

  playlists: [],
  setPlaylists: (playlists) => set({ playlists }),
  addPlaylist: (playlist) =>
    set((state) => ({ playlists: [playlist, ...state.playlists] })),
  updatePlaylist: (id, data) =>
    set((state) => ({
      playlists: state.playlists.map((p) => (p.id === id ? { ...p, ...data } : p)),
      currentPlaylist: state.currentPlaylist?.id === id
        ? { ...state.currentPlaylist, ...data }
        : state.currentPlaylist,
    })),
  removePlaylist: (id) =>
    set((state) => ({
      playlists: state.playlists.filter((p) => p.id !== id),
      currentPlaylist: state.currentPlaylist?.id === id ? null : state.currentPlaylist,
    })),
  currentPlaylist: null,
  setCurrentPlaylist: (playlist) => set({ currentPlaylist: playlist }),
  playlistVideoIndex: 0,
  setPlaylistVideoIndex: (index) => set({ playlistVideoIndex: index }),

  annotationPlaylists: [],
  setAnnotationPlaylists: (annotationPlaylists) => set({ annotationPlaylists }),
  addAnnotationPlaylist: (playlist) =>
    set((state) => ({ annotationPlaylists: [playlist, ...state.annotationPlaylists] })),
  updateAnnotationPlaylist: (id, data) =>
    set((state) => ({
      annotationPlaylists: state.annotationPlaylists.map((p) => (p.id === id ? { ...p, ...data } : p)),
      currentAnnotationPlaylist: state.currentAnnotationPlaylist?.id === id
        ? { ...state.currentAnnotationPlaylist, ...data }
        : state.currentAnnotationPlaylist,
    })),
  removeAnnotationPlaylist: (id) =>
    set((state) => ({
      annotationPlaylists: state.annotationPlaylists.filter((p) => p.id !== id),
      currentAnnotationPlaylist: state.currentAnnotationPlaylist?.id === id ? null : state.currentAnnotationPlaylist,
    })),
  currentAnnotationPlaylist: null,
  setCurrentAnnotationPlaylist: (playlist) => set({ currentAnnotationPlaylist: playlist }),
  annotationPlaylistIndex: 0,
  setAnnotationPlaylistIndex: (index) => set({ annotationPlaylistIndex: index }),

  annotationUserFilter: null,
  setAnnotationUserFilter: (annotationUserFilter) => set({ annotationUserFilter }),

  sidebarOpen: true,
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  addToPlaylistAnnotationId: null,
  setAddToPlaylistAnnotationId: (id) => set({ addToPlaylistAnnotationId: id }),

  // --- NEW STATE ---
  videoProgress: {},
  setVideoProgress: (videoId, position, duration) =>
    set((state) => ({
      videoProgress: { ...state.videoProgress, [videoId]: { position, duration } },
    })),

  annotationSearch: '',
  setAnnotationSearch: (annotationSearch) => set({ annotationSearch }),
  annotationCategoryFilter: null,
  setAnnotationCategoryFilter: (annotationCategoryFilter) => set({ annotationCategoryFilter }),

  selectedVideoIds: new Set<string>(),
  toggleVideoSelection: (id) =>
    set((state) => {
      const next = new Set(state.selectedVideoIds)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { selectedVideoIds: next }
    }),
  selectAllVideos: (ids) => set({ selectedVideoIds: new Set(ids) }),
  deselectAllVideos: () => set({ selectedVideoIds: new Set() }),

  sortBy: 'newest',
  setSortBy: (sortBy) => set({ sortBy }),

  notifications: [],
  setNotifications: (notifications) => set({ notifications }),
  markNotificationRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      unreadCount: Math.max(0, state.unreadCount - 1),
    })),
  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    })),
  unreadCount: 0,
  setUnreadCount: (unreadCount) => set({ unreadCount }),
  showNotifications: false,
  setShowNotifications: (showNotifications) => set({ showNotifications }),

  activities: [],
  setActivities: (activities) => set({ activities }),

  showShortcuts: false,
  setShowShortcuts: (showShortcuts) => set({ showShortcuts }),

  theme: (typeof window !== 'undefined' && (localStorage.getItem('annotube_theme') as 'light' | 'dark' | 'system')) || 'system',
  setTheme: (theme) => {
    if (typeof window !== 'undefined') localStorage.setItem('annotube_theme', theme)
    set({ theme })
  },

  showOnboarding: false,
  setShowOnboarding: (showOnboarding) => set({ showOnboarding }),
  onboardingStep: 0,
  setOnboardingStep: (onboardingStep) => set({ onboardingStep }),

  aiSummary: {},
  setAiSummary: (videoId, summary) =>
    set((state) => ({ aiSummary: { ...state.aiSummary, [videoId]: summary } })),
  aiSummaryLoading: null,
  setAiSummaryLoading: (aiSummaryLoading) => set({ aiSummaryLoading }),

  videoSummary: {},
  setVideoSummary: (videoId, summary) =>
    set((state) => ({ videoSummary: { ...state.videoSummary, [videoId]: summary } })),
  videoSummaryLoading: null,
  setVideoSummaryLoading: (videoSummaryLoading) => set({ videoSummaryLoading }),

  aiPanelSummary: {},
  setAiPanelSummary: (videoId, summary) =>
    set((state) => ({ aiPanelSummary: { ...state.aiPanelSummary, [videoId]: summary } })),
  aiPanelLoading: null,
  setAiPanelLoading: (aiPanelLoading) => set({ aiPanelLoading }),
  showAiPanel: false,
  setShowAiPanel: (showAiPanel) => set({ showAiPanel }),

  videoAiPanelSummary: {},
  setVideoAiPanelSummary: (videoId, summary) =>
    set((state) => ({ videoAiPanelSummary: { ...state.videoAiPanelSummary, [videoId]: summary } })),
  videoAiPanelLoading: null,
  setVideoAiPanelLoading: (videoAiPanelLoading) => set({ videoAiPanelLoading }),
  showVideoAiPanel: false,
  setShowVideoAiPanel: (showVideoAiPanel) => set({ showVideoAiPanel }),

  aiSettings: (() => {
    if (typeof window === 'undefined') return { provider: 'ollama' as const, ollamaUrl: 'http://localhost:11434', model: 'llama3.1', systemPrompt: '', customEndpoint: '', apiKey: '' }
    try {
      const saved = localStorage.getItem('annotube_ai_settings')
      if (saved) return { ...{ provider: 'ollama' as const, ollamaUrl: 'http://localhost:11434', model: 'llama3.1', systemPrompt: '', customEndpoint: '', apiKey: '' }, ...JSON.parse(saved) }
    } catch {}
    return { provider: 'ollama' as const, ollamaUrl: 'http://localhost:11434', model: 'llama3.1', systemPrompt: '', customEndpoint: '', apiKey: '' }
  })(),
  setAiSettings: (settings) =>
    set((state) => {
      const updated = { ...state.aiSettings, ...settings }
      if (typeof window !== 'undefined') localStorage.setItem('annotube_ai_settings', JSON.stringify(updated))
      return { aiSettings: updated }
    }),
}))