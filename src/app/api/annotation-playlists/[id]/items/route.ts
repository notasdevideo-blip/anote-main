import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = req.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id: playlistId } = await params

  const playlist = await db.annotationPlaylist.findUnique({ where: { id: playlistId } })
  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const body = await req.json()
  const { annotationId } = body
  if (!annotationId) return NextResponse.json({ error: 'annotationId is required' }, { status: 400 })

  // Check annotation exists
  const annotation = await db.annotation.findUnique({ where: { id: annotationId } })
  if (!annotation) return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })

  // Check not already in playlist
  const existing = await db.annotationPlaylistItem.findUnique({
    where: { annotationPlaylistId_annotationId: { annotationPlaylistId: playlistId, annotationId } },
  })
  if (existing) return NextResponse.json({ error: 'Already in playlist' }, { status: 409 })

  // Get max sortOrder
  const maxSort = await db.annotationPlaylistItem.aggregate({
    where: { annotationPlaylistId: playlistId },
    _max: { sortOrder: true },
  })
  const nextSort = (maxSort._max.sortOrder ?? -1) + 1

  const item = await db.annotationPlaylistItem.create({
    data: { annotationPlaylistId: playlistId, annotationId, sortOrder: nextSort },
    include: {
      annotation: {
        include: {
          video: { select: { id: true, youtubeId: true, title: true, thumbnailUrl: true } },
          user: { select: { id: true, name: true } },
        },
      },
    },
  })

  // Touch updatedAt on playlist
  await db.annotationPlaylist.update({ where: { id: playlistId }, data: {} })

  return NextResponse.json(item, { status: 201 })
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = req.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id: playlistId } = await params

  const playlist = await db.annotationPlaylist.findUnique({ where: { id: playlistId } })
  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const { annotationId } = await req.json()
  if (!annotationId) return NextResponse.json({ error: 'annotationId is required' }, { status: 400 })

  await db.annotationPlaylistItem.delete({
    where: { annotationPlaylistId_annotationId: { annotationPlaylistId: playlistId, annotationId } },
  })

  return NextResponse.json({ ok: true })
}