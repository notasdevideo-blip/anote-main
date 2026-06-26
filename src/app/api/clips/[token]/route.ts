import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params

  const clip = await db.clip.findUnique({
    where: { token },
    include: {
      video: {
        select: {
          id: true,
          youtubeId: true,
          title: true,
          thumbnailUrl: true,
        },
      },
      user: {
        select: { id: true, name: true },
      },
    },
  })

  if (!clip) {
    return NextResponse.json({ error: 'Clip not found' }, { status: 404 })
  }

  return NextResponse.json({
    id: clip.id,
    token: clip.token,
    title: clip.title,
    content: clip.content,
    startTime: clip.startTime,
    endTime: clip.endTime,
    createdAt: clip.createdAt,
    video: clip.video,
    user: clip.user,
  })
}

// DELETE /api/clips/[token] — delete a clip (only by owner)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const { token } = await params

  const clip = await db.clip.findUnique({ where: { token } })
  if (!clip) {
    return NextResponse.json({ error: 'Clip not found' }, { status: 404 })
  }

  if (clip.userId !== userId) {
    return NextResponse.json({ error: 'Only the clip owner can delete it' }, { status: 403 })
  }

  await db.clip.delete({ where: { token } })
  return NextResponse.json({ success: true })
}