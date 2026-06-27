import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const userId = req.headers.get('x-user-id') || ''

  // Look up by token (for shared video access)
  const share = await db.videoShare.findFirst({
    where: { token: id, isActive: true },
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

  // Determine effective permission
  let effectivePermission = share.permission
  if (userId === share.ownerId) {
    effectivePermission = 'edit'
  } else if (userId) {
    const currentUser = await db.user.findUnique({ where: { id: userId } })
    if (currentUser && currentUser.email === share.sharedWithEmail) {
      effectivePermission = share.permission
    } else {
      effectivePermission = 'view'
    }
  }

  const { video } = share

  // Filter out annotations the current user has hidden from their space
  let visibleAnnotations = video.annotations
  if (userId) {
    const hiddenIds = await db.hiddenAnnotation.findMany({
      where: { userId, annotation: { videoId: video.id } },
      select: { annotationId: true },
    })
    const hiddenSet = new Set(hiddenIds.map((h) => h.annotationId))
    visibleAnnotations = video.annotations.filter((a) => !hiddenSet.has(a.id))
  }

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
      filePath: video.filePath,
      createdAt: video.createdAt,
      annotations: visibleAnnotations.map((a) => ({
        id: a.id,
        content: a.content,
        category: a.category,
        timestamp: a.timestamp,
        endTime: a.endTime,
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: shareId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { permission } = body

  if (permission !== 'view' && permission !== 'edit') {
    return NextResponse.json({ error: 'Permission must be "view" or "edit"' }, { status: 400 })
  }

  const share = await db.videoShare.findFirst({
    where: { id: shareId, ownerId: userId },
  })

  if (!share) {
    return NextResponse.json({ error: 'Share not found' }, { status: 404 })
  }

  const updated = await db.videoShare.update({
    where: { id: shareId },
    data: { permission },
    include: {
      video: { select: { id: true, title: true, youtubeId: true, thumbnailUrl: true } },
    },
  })

  return NextResponse.json(updated)
}