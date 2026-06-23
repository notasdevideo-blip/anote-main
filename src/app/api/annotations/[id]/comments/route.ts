import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: annotationId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  // Verify the annotation exists and the user has access (either owner or via share)
  const annotation = await db.annotation.findUnique({
    where: { id: annotationId },
    include: {
      video: { select: { userId: true } },
    },
  })

  if (!annotation) {
    return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
  }

  // Allow access if user owns the annotation, owns the video, or has a share
  const user = await db.user.findUnique({ where: { id: userId } })
  const hasAccess =
    annotation.userId === userId ||
    annotation.video.userId === userId ||
    (user
      ? await db.videoShare.exists({
          where: {
            videoId: annotation.videoId,
            sharedWithEmail: user.email,
            isActive: true,
          },
        }).catch(() => false)
      : false)

  if (!hasAccess) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  const comments = await db.comment.findMany({
    where: { annotationId },
    include: {
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'asc' },
  })

  return NextResponse.json(comments)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: annotationId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { content } = body

  if (!content || typeof content !== 'string' || content.trim().length === 0) {
    return NextResponse.json({ error: 'Comment content is required' }, { status: 400 })
  }

  const annotation = await db.annotation.findUnique({
    where: { id: annotationId },
    select: { id: true, videoId: true, video: { select: { userId: true } } },
  })

  if (!annotation) {
    return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
  }

  // Check edit permission (owner, video owner, or shared with edit)
  const user = await db.user.findUnique({ where: { id: userId } })
  const isOwner = annotation.video.userId === userId
  const isAnnotationAuthor = annotation.userId === userId
  const hasEditShare = user
    ? await db.videoShare.exists({
        where: {
          videoId: annotation.videoId,
          sharedWithEmail: user.email,
          permission: 'edit',
          isActive: true,
        },
      }).catch(() => false)
    : false

  if (!isOwner && !isAnnotationAuthor && !hasEditShare) {
    // Check if user has at least view access
    const hasViewShare = user
      ? await db.videoShare.exists({
          where: {
            videoId: annotation.videoId,
            sharedWithEmail: user.email,
            isActive: true,
          },
        }).catch(() => false)
      : false
    if (!hasViewShare) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }
  }

  const comment = await db.comment.create({
    data: {
      content: content.trim(),
      annotationId,
      userId,
    },
    include: {
      user: { select: { id: true, name: true } },
    },
  })

  return NextResponse.json(comment, { status: 201 })
}