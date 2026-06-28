import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  // Check if user is the video owner
  const video = await db.video.findUnique({
    where: { id },
    include: {
      annotations: {
        orderBy: { timestamp: 'asc' },
      },
      _count: { select: { annotations: true } },
    },
  })

  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  // Owner access
  if (video.userId === userId) {
    return NextResponse.json(video)
  }

  // Check workspace membership access
  if (video.workspaceId) {
    const wsMember = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: video.workspaceId, userId } },
    })
    if (wsMember) return NextResponse.json(video)
    const ws = await db.workspace.findUnique({ where: { id: video.workspaceId } })
    if (ws?.ownerId === userId) return NextResponse.json(video)
  }

  // Check share access
  const user = await db.user.findUnique({ where: { id: userId } })
  if (user) {
    const share = await db.videoShare.findFirst({
      where: { videoId: id, sharedWithEmail: user.email, isActive: true },
      select: { id: true },
    })
    if (share) return NextResponse.json(video)
  }

  return NextResponse.json({ error: 'Access denied' }, { status: 403 })
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { title, folderId } = body

  const video = await db.video.updateMany({
    where: { id, userId },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(folderId !== undefined ? { folderId: folderId || null } : {}),
    },
  })

  if (video.count === 0) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  const updated = await db.video.findUnique({ where: { id } })
  return NextResponse.json(updated)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  // First verify ownership BEFORE deleting anything
  const video = await db.video.deleteMany({ where: { id, userId } })

  if (video.count === 0) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  // Only delete annotations AFTER confirming ownership (video was deleted)
  await db.annotation.deleteMany({ where: { videoId: id } })

  return NextResponse.json({ success: true })
}