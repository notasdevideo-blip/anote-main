import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

async function canAccessVideo(videoId: string, userId: string, requireEdit = false): Promise<{ allowed: boolean; videoId: string }> {
  const video = await db.video.findUnique({ where: { id: videoId } })
  if (!video) return { allowed: false, videoId }

  // Owner always has full access
  if (video.userId === userId) return { allowed: true, videoId }

  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return { allowed: false, videoId }

  const share = await db.videoShare.findFirst({
    where: { videoId, sharedWithEmail: user.email, isActive: true },
  })

  if (!share) return { allowed: false, videoId }

  if (requireEdit && share.permission !== 'edit') return { allowed: false, videoId }

  return { allowed: true, videoId }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  // Check access (owner or shared)
  const video = await db.video.findUnique({ where: { id: videoId } })
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  const isOwner = video.userId === userId
  let hasShare = false
  if (!isOwner) {
    const user = await db.user.findUnique({ where: { id: userId } })
    if (user) {
      const share = await db.videoShare.findFirst({
        where: { videoId, sharedWithEmail: user.email, isActive: true },
        select: { id: true },
      })
      hasShare = !!share
    }
  }

  if (!isOwner && !hasShare) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  // For shared videos, return ALL annotations on the video (from all users)
  const annotations = await db.annotation.findMany({
    where: { videoId },
    include: {
      _count: { select: { comments: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { timestamp: 'asc' },
  })

  return NextResponse.json(annotations)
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
  const { content, timestamp, category } = body

  if (!content || timestamp === undefined) {
    return NextResponse.json({ error: 'Content and timestamp required' }, { status: 400 })
  }

  // Check access with edit permission
  const access = await canAccessVideo(videoId, userId, true)
  if (!access.allowed) {
    return NextResponse.json({ error: 'Video not found or no edit permission' }, { status: 403 })
  }

  const annotation = await db.annotation.create({
    data: { content, timestamp, category: category || 'note', videoId, userId },
    include: { _count: { select: { comments: true } } },
  })

  return NextResponse.json(annotation, { status: 201 })
}