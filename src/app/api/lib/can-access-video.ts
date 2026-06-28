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
  const video = await db.video.findUnique({ where: { id: videoId } })
  if (!video) return { allowed: false, videoId }

  // Owner always has full access
  if (video.userId === userId) return { allowed: true, videoId }

  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return { allowed: false, videoId }

  const share = await db.videoShare.findFirst({
    where: { videoId, sharedWithEmail: user.email, isActive: true },
  })

  if (share) {
    if (requireEdit && share.permission !== 'edit') return { allowed: false, videoId }
    return { allowed: true, videoId }
  }

  // Check workspace membership
  if (video.workspaceId) {
    const wsMember = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: video.workspaceId, userId } },
    })
    if (wsMember) return { allowed: true, videoId }
    const ws = await db.workspace.findUnique({ where: { id: video.workspaceId } })
    if (ws?.ownerId === userId) return { allowed: true, videoId }
  }

  return { allowed: false, videoId }
}