export type { VideoWithUser, AnnotationWithDetails, UserProfile } from './types'

export interface VideoWithUser {
  id: string
  youtubeUrl: string
  youtubeId: string
  title: string
  thumbnailUrl: string | null
  userId: string
  createdAt: string
  updatedAt: string
  user: { id: string; name: string | null; email: string }
  _count: { annotations: number }
}

export interface AnnotationWithDetails {
  id: string
  content: string
  timestamp: number
  videoId: string
  userId: string
  createdAt: string
  updatedAt: string
  user: { id: string; name: string | null }
  video?: { id: string; title: string; youtubeId: string; thumbnailUrl: string | null }
}

export interface UserProfile {
  id: string
  email: string
  name: string | null
  bio: string | null
  avatarUrl: string | null
  createdAt: string
  updatedAt: string
  _count: { videos: number; annotations: number }
}