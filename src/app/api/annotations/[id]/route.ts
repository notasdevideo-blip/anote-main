import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

async function canEditAnnotation(annotationId: string, userId: string): Promise<boolean> {
  const annotation = await db.annotation.findUnique({
    where: { id: annotationId },
    select: { userId: true, videoId: true },
  })
  if (!annotation) return false

  // Owner of annotation
  if (annotation.userId === userId) return true

  // Owner of video
  const video = await db.video.findUnique({ where: { id: annotation.videoId } })
  if (video && video.userId === userId) return true

  // Shared with edit permission
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return false
  const share = await db.videoShare.findFirst({
    where: {
      videoId: annotation.videoId,
      sharedWithEmail: user.email,
      permission: 'edit',
      isActive: true,
    },
    select: { id: true },
  })
  if (share) return true

  // Workspace member access
  if (video?.workspaceId) {
    const wsMember = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: video.workspaceId, userId } },
    })
    if (wsMember) return true
    const ws = await db.workspace.findUnique({ where: { id: video.workspaceId } })
    if (ws?.ownerId === userId) return true
  }

  return false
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
  const { content, timestamp, endTime, category } = body

  const canEdit = await canEditAnnotation(id, userId)
  if (!canEdit) {
    return NextResponse.json({ error: 'Annotation not found or no edit permission' }, { status: 404 })
  }

  const updated = await db.annotation.update({
    where: { id },
    data: {
      ...(content !== undefined && { content }),
      ...(timestamp !== undefined && { timestamp }),
      ...(endTime !== undefined && { endTime: endTime || null }),
      ...(category !== undefined && { category: category || null }),
    },
    include: { _count: { select: { comments: true } } },
  })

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

  const canEdit = await canEditAnnotation(id, userId)
  if (!canEdit) {
    return NextResponse.json({ error: 'Annotation not found or no edit permission' }, { status: 404 })
  }

  await db.annotation.delete({ where: { id } })

  return NextResponse.json({ success: true })
}