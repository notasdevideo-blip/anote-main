import { db } from '@/lib/db'

/**
 * Check if a user has access to a video.
 * Access is granted if the user is:
 * 1. The video owner
 * 2. A recipient of an active share for this video
 * 3. A workspace member (or workspace owner)
 */
export async function canAccessVideo(
  videoId: string,
  userId: string,
  requireEdit = false
): Promise<{ allowed: boolean; videoId: string }> {
  const [video, user] = await Promise.all([
    db.video.findUnique({ where: { id: videoId } }),
    db.user.findUnique({ where: { id: userId } }),
  ])
  if (!video) return { allowed: false, videoId }

  // Owner always has full access
  if (video.userId === userId) return { allowed: true, videoId }
  if (!user) return { allowed: false, videoId }

  const [share, workspaceAccess] = await Promise.all([
    user.email
      ? db.videoShare.findFirst({
          where: { videoId, sharedWithEmail: user.email, isActive: true },
        })
      : Promise.resolve(null),
    video.workspaceId
      ? (async () => {
          const wsMember = await db.workspaceMember.findUnique({
            where: { workspaceId_userId: { workspaceId: video.workspaceId!, userId } },
          })
          if (wsMember) return true
          const ws = await db.workspace.findUnique({ where: { id: video.workspaceId! } })
          return ws?.ownerId === userId
        })()
      : Promise.resolve(false),
  ])

  if (share) {
    if (requireEdit && share.permission !== 'edit') return { allowed: false, videoId }
    return { allowed: true, videoId }
  }

  if (workspaceAccess) return { allowed: true, videoId }

  return { allowed: false, videoId }
}