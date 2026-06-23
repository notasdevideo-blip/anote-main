import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const playlist = await db.playlist.findUnique({
    where: { id },
    include: {
      _count: { select: { items: true } },
      items: {
        include: {
          video: {
            select: {
              id: true,
              youtubeId: true,
              youtubeUrl: true,
              title: true,
              thumbnailUrl: true,
              _count: { select: { annotations: true } },
            },
          },
        },
        orderBy: { sortOrder: 'asc' },
      },
    },
  })

  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })
  }

  return NextResponse.json(playlist)
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json()
  const { name, description } = body

  const playlist = await db.playlist.findUnique({ where: { id } })
  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })
  }

  const updated = await db.playlist.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(description !== undefined ? { description: description?.trim() || '' } : {}),
    },
    include: { _count: { select: { items: true } } },
  })

  return NextResponse.json(updated)
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const playlist = await db.playlist.findUnique({ where: { id } })
  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })
  }

  await db.playlist.delete({ where: { id } })
  return NextResponse.json({ success: true })
}