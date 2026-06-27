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
}

export interface Folder {
  id: string
  name: string
  color: string
  sortOrder: number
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

  // Shared video state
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

  // Workspace state
  workspaces: Workspace[]
  setWorkspaces: (workspaces: Workspace[]) => void
  addWorkspace: (workspace: Workspace) => void
  updateWorkspace: (id: string, data: Partial<Workspace>) => void
  removeWorkspace: (id: string) => void
  currentWorkspace: Workspace | null
  setCurrentWorkspace: (workspace: Workspace | null) => void
  workspaceVideos: VideoWithCounts[]
  setWorkspaceVideos: (videos: VideoWithCounts[]) => void

  // Annotation playlist state
  annotationPlaylists: AnnotationPlaylist[]
  setAnnotationPlaylists: (playlists: AnnotationPlaylist[]) => void
  addAnnotationPlaylist: (playlist: AnnotationPlaylist) => void
  updateAnnotationPlaylist: (id: string, data: Partial<AnnotationPlaylist>) => void
  removeAnnotationPlaylist: (id: string) => void
  currentAnnotationPlaylist: AnnotationPlaylist | null
  setCurrentAnnotationPlaylist: (playlist: AnnotationPlaylist | null) => void
  annotationPlaylistIndex: number
  setAnnotationPlaylistIndex: (index: number) => void

  // Playlist state
  playlists: Playlist[]
  setPlaylists: (playlists: Playlist[]) => void
  addPlaylist: (playlist: Playlist) => void
  updatePlaylist: (id: string, data: Partial<Playlist>) => void
  removePlaylist: (id: string) => void
  currentPlaylist: Playlist | null
  setCurrentPlaylist: (playlist: Playlist | null) => void
  playlistVideoIndex: number
  setPlaylistVideoIndex: (index: number) => void

  // Annotation user filter: null = show all, string = filter by userId
  annotationUserFilter: string | null
  setAnnotationUserFilter: (userId: string | null) => void

  sidebarOpen: boolean
  // Add-to-playlist popover state
  addToPlaylistAnnotationId: string | null
  setAddToPlaylistAnnotationId: (id: string | null) => void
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
}))