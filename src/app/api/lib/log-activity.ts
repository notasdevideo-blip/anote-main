import { db } from '@/lib/db'

export async function logActivity(userId: string, type: string, title: string, videoId?: string) {
  await db.activity.create({
    data: {
      userId,
      type,
      title,
      ...(videoId ? { videoId } : {}),
    },
  })
}
