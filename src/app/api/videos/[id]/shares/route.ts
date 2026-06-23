import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const video = await db.video.findFirst({ where: { id: videoId, userId } })
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  const shares = await db.videoShare.findMany({
    where: { videoId, isActive: true },
    include: {
      video: { select: { id: true, title: true, youtubeId: true, thumbnailUrl: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(shares)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { email, permission = 'view' } = body

  if (!email || typeof email !== 'string') {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 })
  }

  const normalizedEmail = email.trim().toLowerCase()

  const video = await db.video.findFirst({ where: { id: videoId, userId } })
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  // Check if share already exists for this email
  const existing = await db.videoShare.findFirst({
    where: { videoId, sharedWithEmail: normalizedEmail, isActive: true },
  })

  if (existing) {
    // Update permission if changed
    if (existing.permission !== permission) {
      const updated = await db.videoShare.update({
        where: { id: existing.id },
        data: { permission },
        include: {
          video: { select: { id: true, title: true, youtubeId: true, thumbnailUrl: true } },
        },
      })
      return NextResponse.json(updated)
    }
    return NextResponse.json(existing)
  }

  // Generate a unique share token
  const crypto = await import('crypto')
  const token = crypto.randomBytes(16).toString('hex')

  const share = await db.videoShare.create({
    data: {
      token,
      videoId,
      ownerId: userId,
      sharedWithEmail: normalizedEmail,
      permission,
    },
    include: {
      video: { select: { id: true, title: true, youtubeId: true, thumbnailUrl: true } },
    },
  })

  return NextResponse.json(share, { status: 201 })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { shareId } = body

  if (!shareId) {
    return NextResponse.json({ error: 'Share ID required' }, { status: 400 })
  }

  const share = await db.videoShare.findFirst({
    where: { id: shareId, videoId, ownerId: userId },
  })

  if (!share) {
    return NextResponse.json({ error: 'Share not found' }, { status: 404 })
  }

  await db.videoShare.update({
    where: { id: shareId },
    data: { isActive: false },
  })

  return NextResponse.json({ success: true })
}