import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const video = await db.video.findFirst({
    where: { id, userId },
    include: {
      annotations: {
        orderBy: { timestamp: 'asc' },
      },
      _count: { select: { annotations: true } },
    },
  })

  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  return NextResponse.json(video)
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { title } = body

  const video = await db.video.updateMany({
    where: { id, userId },
    data: { title },
  })

  if (video.count === 0) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  const updated = await db.video.findUnique({ where: { id } })
  return NextResponse.json(updated)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  await db.annotation.deleteMany({ where: { videoId: id } })
  const video = await db.video.deleteMany({ where: { id, userId } })

  if (video.count === 0) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  return NextResponse.json({ success: true })
}