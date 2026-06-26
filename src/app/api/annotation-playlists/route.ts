import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const playlists = await db.annotationPlaylist.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { items: true } },
      items: {
        orderBy: { sortOrder: 'asc' },
        include: {
          annotation: {
            include: {
              video: { select: { id: true, youtubeId: true, title: true, thumbnailUrl: true } },
              user: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  })

  return NextResponse.json(playlists)
}

export async function POST(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { name, description } = body
  if (!name?.trim()) return NextResponse.json({ error: 'Name is required' }, { status: 400 })

  const playlist = await db.annotationPlaylist.create({
    data: {
      name: name.trim(),
      description: description?.trim() || '',
      userId,
    },
    include: { _count: { select: { items: true } } },
  })

  return NextResponse.json(playlist, { status: 201 })
}