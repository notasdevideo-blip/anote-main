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

  const { orderedAnnotationIds } = await req.json()
  if (!Array.isArray(orderedAnnotationIds)) {
    return NextResponse.json({ error: 'orderedAnnotationIds array is required' }, { status: 400 })
  }

  await Promise.all(
    orderedAnnotationIds.map((annotationId: string, index: number) =>
      db.annotationPlaylistItem.updateMany({
        where: { annotationPlaylistId: playlistId, annotationId },
        data: { sortOrder: index },
      })
    )
  )

  return NextResponse.json({ ok: true })
}