import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: annotationId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  // Verify annotation exists
  const annotation = await db.annotation.findUnique({ where: { id: annotationId } })
  if (!annotation) {
    return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
  }

  // Don't allow hiding your own annotations (use DELETE instead)
  if (annotation.userId === userId) {
    return NextResponse.json({ error: 'Use DELETE to remove your own annotations' }, { status: 400 })
  }

  // Verify user has access to the video this annotation belongs to
  const [video, user] = await Promise.all([
    db.video.findUnique({ where: { id: annotation.videoId } }),
    db.user.findUnique({ where: { id: userId }, select: { email: true } }),
  ])
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  const hasAccess =
    video.userId === userId ||
    (user?.email && await db.videoShare.findFirst({
      where: { videoId: video.id, sharedWithEmail: user.email, isActive: true },
    }))

  if (!hasAccess && video.workspaceId) {
    const [wsMember, ws] = await Promise.all([
      db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: video.workspaceId, userId } },
      }),
      db.workspace.findUnique({ where: { id: video.workspaceId } }),
    ])
    if (!wsMember && ws?.ownerId !== userId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }
  } else if (!hasAccess) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  await db.hiddenAnnotation.upsert({
    where: { userId_annotationId: { userId, annotationId } },
    create: { userId, annotationId },
    update: {},
  })

  return NextResponse.json({ hidden: true })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: annotationId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  await db.hiddenAnnotation.deleteMany({
    where: { userId, annotationId },
  })

  return NextResponse.json({ hidden: false })
}
