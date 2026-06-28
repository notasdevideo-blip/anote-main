import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get('x-user-id')
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: videoId } = await params

    const progress = await db.videoProgress.findUnique({
      where: { videoId_userId: { videoId, userId } },
    })

    return NextResponse.json(progress)
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch video progress' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get('x-user-id')
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: videoId } = await params
    const body = await request.json()
    const { position, duration } = body

    if (position === undefined || duration === undefined) {
      return NextResponse.json(
        { error: 'position and duration are required' },
        { status: 400 }
      )
    }

    const progress = await db.videoProgress.upsert({
      where: { videoId_userId: { videoId, userId } },
      update: { position, duration },
      create: { videoId, userId, position, duration },
    })

    return NextResponse.json(progress)
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update video progress' }, { status: 500 })
  }
}