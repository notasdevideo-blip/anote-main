import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const playlists = await db.playlist.findMany({
    where: { userId },
    include: {
      _count: { select: { items: true } },
      items: {
        include: {
          video: {
            select: {
              id: true,
              youtubeId: true,
              youtubeUrl: true,
              filePath: true,
              title: true,
              thumbnailUrl: true,
              _count: { select: { annotations: true } },
            },
          },
        },
        orderBy: { sortOrder: 'asc' },
      },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return NextResponse.json(playlists)
}

export async function POST(request: Request) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { name, description } = body

  if (!name?.trim()) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  }

  const playlist = await db.playlist.create({
    data: {
      name: name.trim(),
      description: description?.trim() || '',
      userId,
    },
    include: {
      _count: { select: { items: true } },
    },
  })

  return NextResponse.json(playlist, { status: 201 })
}