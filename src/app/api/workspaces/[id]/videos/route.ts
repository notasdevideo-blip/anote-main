import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  // Check access
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: id, userId } },
  })
  const workspace = await db.workspace.findUnique({ where: { id } })
  if (!membership && workspace?.ownerId !== userId) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  const videos = await db.video.findMany({
    where: { workspaceId: id },
    include: {
      _count: { select: { annotations: true } },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return NextResponse.json(videos)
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

  // Check workspace access
  const membership = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: id, userId } },
  })
  const workspace = await db.workspace.findUnique({ where: { id } })
  if (!membership && workspace?.ownerId !== userId) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  // Check video exists and user owns it
  const video = await db.video.findUnique({ where: { id: videoId } })
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  if (video.userId !== userId && workspace?.ownerId !== userId) {
    const isMemberAdmin = membership?.role === 'admin'
    if (!isMemberAdmin) {
      return NextResponse.json({ error: 'Only video owner, workspace owner, or admins can add videos' }, { status: 403 })
    }
  }

  const updated = await db.video.update({
    where: { id: videoId },
    data: { workspaceId: id },
    include: {
      _count: { select: { annotations: true } },
    },
  })

  return NextResponse.json(updated)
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

  // Check workspace access (owner or admin)
  const workspace = await db.workspace.findUnique({ where: { id } })
  if (!workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
  }

  if (workspace.ownerId !== userId) {
    const member = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: id, userId } },
    })
    if (!member || member.role === 'member') {
      return NextResponse.json({ error: 'Only owners and admins can remove videos' }, { status: 403 })
    }
  }

  await db.video.update({
    where: { id: videoId },
    data: { workspaceId: null },
  })

  return NextResponse.json({ success: true })
}