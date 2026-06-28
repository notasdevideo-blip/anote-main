import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

// GET /api/clips — list current user's clips (optionally filtered by videoId)
export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const { searchParams } = new URL(req.url)
  const videoId = searchParams.get('videoId')

  const where: Record<string, unknown> = { userId }
  if (videoId) {
    where.videoId = videoId
  }

  const clips = await db.clip.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      video: { select: { id: true, youtubeId: true, title: true, thumbnailUrl: true } },
      user: { select: { id: true, name: true } },
    },
  })

  return NextResponse.json(clips)
}

// POST /api/clips — create a new clip
export async function POST(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { annotationId, startTime, endTime, title, content, videoId } = body

  if (!startTime || !endTime || endTime <= startTime) {
    return NextResponse.json({ error: 'Valid start and end times required' }, { status: 400 })
  }
  if (!videoId) {
    return NextResponse.json({ error: 'Video ID required' }, { status: 400 })
  }

  // Verify the user has access to the video (owner, shared, or workspace member)
  const video = await db.video.findFirst({
    where: { id: videoId },
  })

  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  // Check access: owner, shared with, or workspace member
  const isOwner = video.userId === userId
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } })
  const sharedAccess = user
    ? await db.videoShare.findFirst({ where: { videoId, sharedWithEmail: user.email, isActive: true } })
    : null
  const workspaceAccess = video.workspaceId
    ? await db.workspaceMember.findFirst({ where: { workspaceId: video.workspaceId, userId } })
    : null

  if (!isOwner && !sharedAccess && !workspaceAccess) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  // If annotationId is provided, verify it belongs to this video
  if (annotationId) {
    const annotation = await db.annotation.findFirst({
      where: { id: annotationId, videoId },
    })
    if (!annotation) {
      return NextResponse.json({ error: 'Annotation not found for this video' }, { status: 404 })
    }
  }

  // Generate a short, unique token
  const token = crypto.randomBytes(6).toString('base64url')

  const clip = await db.clip.create({
    data: {
      token,
      title: (title || 'Clip').slice(0, 200),
      content: (content || '').slice(0, 5000),
      startTime,
      endTime,
      videoId,
      annotationId: annotationId || null,
      userId,
    },
    include: {
      video: { select: { id: true, youtubeId: true, title: true, thumbnailUrl: true } },
      user: { select: { id: true, name: true } },
    },
  })

  return NextResponse.json(clip)
}