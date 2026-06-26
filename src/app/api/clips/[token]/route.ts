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