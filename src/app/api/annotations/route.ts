import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { logActivity } from '@/app/api/lib/log-activity'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

// GET /api/annotations?videoId=xxx — fetch annotations for a video the user can access
export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get('x-user-id')
    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const videoId = searchParams.get('videoId')

    if (!videoId) {
      return NextResponse.json(
        { error: 'videoId is required' },
        { status: 400 }
      )
    }

    // Verify user has access to this video
    const access = await canAccessVideo(videoId, userId)
    if (!access.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const annotations = await db.annotation.findMany({
      where: { videoId },
      include: {
        video: { select: { id: true, title: true, youtubeId: true, thumbnailUrl: true } },
        user: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })

    return NextResponse.json(annotations)
  } catch (error) {
    console.error('Failed to fetch annotations:', error)
    return NextResponse.json({ error: 'Failed to fetch annotations' }, { status: 500 })
  }
}

// POST /api/annotations — create an annotation (userId taken from header, not body)
export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('x-user-id')
    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 })
    }

    const body = await request.json()
    const { content, timestamp, videoId, endTime, category } = body

    if (!content || timestamp === undefined || !videoId) {
      return NextResponse.json(
        { error: 'content, timestamp, and videoId are required' },
        { status: 400 }
      )
    }

    // Verify user has edit access to this video
    const access = await canAccessVideo(videoId, userId, true)
    if (!access.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const annotation = await db.annotation.create({
      data: {
        content,
        timestamp,
        ...(endTime !== undefined && { endTime: endTime || null }),
        ...(category && { category }),
        videoId,
        userId, // From header, NOT from client body
      },
      include: {
        user: { select: { id: true, name: true } },
        video: { select: { id: true, title: true, youtubeId: true } },
      },
    })

    const user = await db.user.findUnique({ where: { id: userId }, select: { name: true } })
    await logActivity(userId, 'addedAnnotation', `${user?.name || 'Someone'} added an annotation`, videoId)

    return NextResponse.json(annotation, { status: 201 })
  } catch (error) {
    console.error('Failed to create annotation:', error)
    return NextResponse.json({ error: 'Failed to create annotation' }, { status: 500 })
  }
}