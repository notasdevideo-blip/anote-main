import { db } from '@/lib/db'

export function logActivity(userId: string, type: string, title: string, videoId?: string) {
  db.activity.create({
    data: {
      userId,
      type,
      title,
      ...(videoId ? { videoId } : {}),
    },
  }).catch((err) => console.error('Failed to log activity:', err))
}
