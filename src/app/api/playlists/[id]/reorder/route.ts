import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json()
  const { orderedVideoIds } = body as { orderedVideoIds: string[] }

  if (!Array.isArray(orderedVideoIds)) {
    return NextResponse.json({ error: 'orderedVideoIds array is required' }, { status: 400 })
  }

  const playlist = await db.playlist.findUnique({ where: { id } })
  if (!playlist || playlist.userId !== userId) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })
  }

  // Update sortOrder for each item
  await Promise.all(
    orderedVideoIds.map((videoId: string, index: number) =>
      db.playlistVideo.updateMany({
        where: { playlistId: id, videoId },
        data: { sortOrder: index },
      })
    )
  )

  return NextResponse.json({ success: true })
}