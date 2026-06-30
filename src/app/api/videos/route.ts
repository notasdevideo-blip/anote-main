import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const take = Math.min(Number(req.nextUrl.searchParams.get('take')) || 100, 500)
  const videos = await db.video.findMany({
    where: { userId },
    include: {
      _count: { select: { annotations: true } },
      annotations: {
        orderBy: { createdAt: 'desc' },
        take: 3,
      },
    },
    orderBy: { updatedAt: 'desc' },
    take,
  })

  return NextResponse.json(videos)
}

export async function POST(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { youtubeUrl, videoUrl } = body

  // Direct video URL (non-YouTube) — store as filePath for NativeVideoPlayer
  if (videoUrl) {
    try {
      new URL(videoUrl)
    } catch {
      return NextResponse.json({ error: 'Invalid video URL' }, { status: 400 })
    }

    // Deduplicate by filePath
    const existing = await db.video.findFirst({
      where: { userId, filePath: videoUrl },
    })
    if (existing) {
      return NextResponse.json(existing, { status: 200 })
    }

    // Extract a title from the URL
    const urlPath = new URL(videoUrl).pathname
    const fileName = urlPath.split('/').pop() || 'Video'
    const title = decodeURIComponent(fileName.replace(/\.[^.]+$/, ''))

    const video = await db.video.create({
      data: {
        title,
        filePath: videoUrl,
        youtubeUrl: '',
        youtubeId: '',
        thumbnailUrl: '',
        userId,
      },
      include: { _count: { select: { annotations: true } } },
    })

    return NextResponse.json(video, { status: 201 })
  }

  // YouTube URL path
  const youtubeId = extractYouTubeId(youtubeUrl)
  if (!youtubeId) {
    return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 })
  }

  const existing = await db.video.findFirst({
    where: { userId, youtubeId },
  })
  if (existing) {
    return NextResponse.json(existing, { status: 200 })
  }

  const title = `YouTube Video - ${youtubeId}`
  const thumbnailUrl = `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`

  const video = await db.video.create({
    data: {
      youtubeUrl,
      youtubeId,
      title,
      thumbnailUrl,
      userId,
    },
    include: { _count: { select: { annotations: true } } },
  })

  return NextResponse.json(video, { status: 201 })
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ]
  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match) return match[1]
  }
  return null
}