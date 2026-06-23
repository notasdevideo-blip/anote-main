import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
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

  const items = await db.playlistVideo.findMany({
    where: { playlistId: id },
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
  })

  return NextResponse.json(items)
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json()
  const { videoId } = body

  if (!videoId) {
    return NextResponse.json({ error: 'Video ID is required' }, { status: 400 })
  }

  const playlist = await db.playlist.findUnique({ where: { id } })
  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })
  }

  // Check if video exists
  const video = await db.video.findUnique({ where: { id: videoId } })
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  // Check if already in playlist
  const existing = await db.playlistVideo.findUnique({
    where: { playlistId_videoId: { playlistId: id, videoId } },
  })
  if (existing) {
    return NextResponse.json({ error: 'Video already in playlist' }, { status: 409 })
  }

  // Get max sortOrder
  const maxSort = await db.playlistVideo.aggregate({
    where: { playlistId: id },
    _max: { sortOrder: true },
  })

  const item = await db.playlistVideo.create({
    data: {
      playlistId: id,
      videoId,
      sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
    },
    include: {
      video: {
        select: {
          id: true,
          youtubeId: true,
          title: true,
          thumbnailUrl: true,
          _count: { select: { annotations: true } },
        },
      },
    },
  })

  return NextResponse.json(item, { status: 201 })
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json()
  const { videoId } = body

  if (!videoId) {
    return NextResponse.json({ error: 'Video ID is required' }, { status: 400 })
  }

  const playlist = await db.playlist.findUnique({ where: { id } })
  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })
  }

  await db.playlistVideo.delete({
    where: { playlistId_videoId: { playlistId: id, videoId } },
  })

  return NextResponse.json({ success: true })
}