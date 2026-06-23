import { create } from 'zustand';

export type Page = 'dashboard' | 'annotate' | 'profile';

export interface User {
  id: string;
  name: string;
  email: string;
  bio: string;
  avatar: string;
  createdAt: string;
  _count?: { videos: number; annotations: number };
}

export interface Video {
  id: string;
  youtubeUrl: string;
  youtubeId: string;
  title: string;
  thumbnail: string;
  userId: string;
  createdAt: string;
  user?: { id: string; name: string; avatar: string };
  _count?: { annotations: number };
  annotations?: Annotation[];
}

export interface Annotation {
  id: string;
  timestamp: number;
  note: string;
  videoId: string;
  userId: string;
  createdAt: string;
  user?: { id: string; name: string; avatar: string };
  video?: { id: string; title: string; youtubeId: string; thumbnail: string };
}

interface AppState {
  currentPage: Page;
  currentUserId: string | null;
  currentVideoId: string | null;
  sidebarOpen: boolean;
  users: User[];
  videos: Video[];
  currentVideo: Video | null;
  currentUser: User | null;
  annotations: Annotation[];
  recentAnnotations: Annotation[];
  loading: boolean;

  setCurrentPage: (page: Page) => void;
  setCurrentUserId: (id: string | null) => void;
  setCurrentVideoId: (id: string | null) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setUsers: (users: User[]) => void;
  setVideos: (videos: Video[]) => void;
  setCurrentVideo: (video: Video | null) => void;
  setCurrentUser: (user: User | null) => void;
  setAnnotations: (annotations: Annotation[]) => void;
  setRecentAnnotations: (annotations: Annotation[]) => void;
  setLoading: (loading: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  currentPage: 'dashboard',
  currentUserId: null,
  currentVideoId: null,
  sidebarOpen: true,
  users: [],
  videos: [],
  currentVideo: null,
  currentUser: null,
  annotations: [],
  recentAnnotations: [],
  loading: false,

  setCurrentPage: (page) => set({ currentPage: page }),
  setCurrentUserId: (id) => set({ currentUserId: id }),
  setCurrentVideoId: (id) => set({ currentVideoId: id }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setUsers: (users) => set({ users }),
  setVideos: (videos) => set({ videos }),
  setCurrentVideo: (video) => set({ currentVideo: video }),
  setCurrentUser: (user) => set({ currentUser: user }),
  setAnnotations: (annotations) => set({ annotations }),
  setRecentAnnotations: (annotations) => set({ recentAnnotations: annotations }),
  setLoading: (loading) => set({ loading }),
}));