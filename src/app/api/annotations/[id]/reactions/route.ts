import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get('x-user-id')
    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 })
    }

    const { id: annotationId } = await params

    // Verify user has access to the video this annotation belongs to
    const annotation = await db.annotation.findUnique({
      where: { id: annotationId },
      select: { videoId: true },
    })
    if (!annotation) {
      return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
    }

    const access = await canAccessVideo(annotation.videoId, userId)
    if (!access.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const reactions = await db.reaction.findMany({
      where: { annotationId },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(reactions)
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch reactions' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get('x-user-id')
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: annotationId } = await params

    // Verify user has access to the video this annotation belongs to
    const annotation = await db.annotation.findUnique({
      where: { id: annotationId },
      select: { videoId: true },
    })
    if (!annotation) {
      return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
    }

    const access = await canAccessVideo(annotation.videoId, userId)
    if (!access.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const body = await request.json()
    const { emoji } = body

    if (!emoji) {
      return NextResponse.json({ error: 'emoji is required' }, { status: 400 })
    }

    // Check if the user already reacted with this emoji
    const existing = await db.reaction.findUnique({
      where: {
        annotationId_userId_emoji: { annotationId, userId, emoji },
      },
    })

    if (existing) {
      // Remove the reaction (toggle off)
      await db.reaction.delete({ where: { id: existing.id } })
    } else {
      // Create the reaction (toggle on)
      await db.reaction.create({
        data: { annotationId, userId, emoji },
      })
    }

    // Return the updated list of reactions for this annotation
    const reactions = await db.reaction.findMany({
      where: { annotationId },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(reactions)
  } catch (error) {
    return NextResponse.json({ error: 'Failed to toggle reaction' }, { status: 500 })
  }
}