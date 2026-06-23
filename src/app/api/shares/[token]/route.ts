import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params
  const userId = req.headers.get('x-user-id') || ''

  const share = await db.videoShare.findFirst({
    where: { token, isActive: true },
    include: {
      video: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          annotations: {
            orderBy: { timestamp: 'asc' },
            include: {
              user: { select: { id: true, name: true } },
              _count: { select: { comments: true } },
            },
          },
        },
      },
      owner: { select: { id: true, name: true, email: true } },
    },
  })

  if (!share) {
    return NextResponse.json({ error: 'Share link not found or expired' }, { status: 404 })
  }

  // Determine effective permission: check if user is the owner or the invitee
  let effectivePermission = share.permission
  if (userId === share.ownerId) {
    effectivePermission = 'edit'
  } else if (userId) {
    // Look up the current user's email to see if they match
    const currentUser = await db.user.findUnique({ where: { id: userId } })
    if (currentUser && currentUser.email === share.sharedWithEmail) {
      effectivePermission = share.permission
    }
    // If email doesn't match, still allow view access (open link)
    else {
      effectivePermission = 'view'
    }
  }

  const { video } = share

  return NextResponse.json({
    share: {
      id: share.id,
      token: share.token,
      permission: share.permission,
      effectivePermission,
      sharedWithEmail: share.sharedWithEmail,
      createdAt: share.createdAt,
    },
    owner: share.owner,
    video: {
      id: video.id,
      youtubeUrl: video.youtubeUrl,
      youtubeId: video.youtubeId,
      title: video.title,
      thumbnailUrl: video.thumbnailUrl,
      createdAt: video.createdAt,
      annotations: video.annotations.map((a) => ({
        id: a.id,
        content: a.content,
        category: a.category,
        timestamp: a.timestamp,
        videoId: a.videoId,
        userId: a.userId,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
        user: a.user,
        _count: a._count,
      })),
    },
  })
}