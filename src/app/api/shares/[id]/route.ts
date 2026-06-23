import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: shareId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { permission } = body

  if (permission !== 'view' && permission !== 'edit') {
    return NextResponse.json({ error: 'Permission must be "view" or "edit"' }, { status: 400 })
  }

  const share = await db.videoShare.findFirst({
    where: { id: shareId, ownerId: userId },
  })

  if (!share) {
    return NextResponse.json({ error: 'Share not found' }, { status: 404 })
  }

  const updated = await db.videoShare.update({
    where: { id: shareId },
    data: { permission },
    include: {
      video: { select: { id: true, title: true, youtubeId: true, thumbnailUrl: true } },
    },
  })

  return NextResponse.json(updated)
}