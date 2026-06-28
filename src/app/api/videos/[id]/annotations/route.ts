import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  // Check access (owner, shared, or workspace member)
  const access = await canAccessVideo(videoId, userId)
  if (!access.allowed) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  // For shared videos, return ALL annotations on the video (from all users),
  // excluding ones the current user has hidden from their space
  const hiddenIds = await db.hiddenAnnotation.findMany({
    where: { userId, annotation: { videoId } },
    select: { annotationId: true },
  })
  const hiddenSet = new Set(hiddenIds.map((h) => h.annotationId))

  const annotations = await db.annotation.findMany({
    where: { videoId },
    include: {
      _count: { select: { comments: true } },
      user: { select: { id: true, name: true } },
      reactions: { include: { user: { select: { name: true } } } },
    },
    orderBy: { timestamp: 'asc' },
  })

  // Filter out hidden annotations
  const visible = annotations.filter((a) => !hiddenSet.has(a.id))

  return NextResponse.json(visible)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { content, timestamp, endTime, category } = body

  if (!content || timestamp === undefined) {
    return NextResponse.json({ error: 'Content and timestamp required' }, { status: 400 })
  }

  // Check access with edit permission
  const access = await canAccessVideo(videoId, userId, true)
  if (!access.allowed) {
    return NextResponse.json({ error: 'Video not found or no edit permission' }, { status: 403 })
  }

  const annotation = await db.annotation.create({
    data: { content, timestamp, ...(endTime !== undefined && { endTime: endTime || null }), ...(category && { category }), videoId, userId },
    include: { _count: { select: { comments: true } } },
  })

  return NextResponse.json(annotation, { status: 201 })
}