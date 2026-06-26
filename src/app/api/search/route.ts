import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const q = req.nextUrl.searchParams.get('q')?.trim()
  if (!q || q.length < 2) {
    return NextResponse.json({ videos: [], annotations: [] })
  }

  // Search video titles
  const videos = await db.video.findMany({
    where: {
      userId,
      title: { contains: q, mode: 'insensitive' },
    },
    include: {
      _count: { select: { annotations: true } },
    },
    orderBy: { updatedAt: 'desc' },
  })

  // Search all annotations for this user's videos
  const annotations = await db.annotation.findMany({
    where: {
      video: { userId },
      content: { contains: q, mode: 'insensitive' },
    },
    include: {
      video: {
        select: { id: true, title: true, youtubeId: true, thumbnailUrl: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return NextResponse.json({ videos, annotations })
}