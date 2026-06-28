import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { logActivity } from '@/app/api/lib/log-activity'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const videoId = searchParams.get('videoId')
    const userId = searchParams.get('userId')

    if (!videoId && !userId) {
      return NextResponse.json(
        { error: 'videoId or userId is required' },
        { status: 400 }
      )
    }

    const annotations = await db.annotation.findMany({
      where: {
        ...(videoId ? { videoId } : {}),
        ...(userId ? { userId } : {}),
      },
      include: {
        video: { select: { id: true, title: true, youtubeId: true, thumbnailUrl: true } },
        user: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(annotations)
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch annotations' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { content, timestamp, videoId, userId } = body

    if (!content || timestamp === undefined || !videoId || !userId) {
      return NextResponse.json(
        { error: 'content, timestamp, videoId, and userId are required' },
        { status: 400 }
      )
    }

    const annotation = await db.annotation.create({
      data: {
        content,
        timestamp,
        videoId,
        userId,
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
    return NextResponse.json({ error: 'Failed to create annotation' }, { status: 500 })
  }
}