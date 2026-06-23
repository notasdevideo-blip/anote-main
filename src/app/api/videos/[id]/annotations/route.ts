import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const annotations = await db.annotation.findMany({
    where: { videoId, userId },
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

  const video = await db.video.findFirst({ where: { id: videoId, userId } })
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  const annotation = await db.annotation.create({
    data: { content, timestamp, category: category || 'note', videoId, userId },
  })

  return NextResponse.json(annotation, { status: 201 })
}