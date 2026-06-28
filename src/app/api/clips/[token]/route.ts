import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params
  const userId = req.headers.get('x-user-id') || ''

  const clip = await db.clip.findUnique({
    where: { token },
    include: {
      video: {
        select: {
          id: true,
          userId: true,
          workspaceId: true,
          youtubeId: true,
          title: true,
          thumbnailUrl: true,
          filePath: true,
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

  // Access check: clip owner always has access
  if (userId && clip.userId === userId) {
    return NextResponse.json(clipToResponse(clip))
  }

  // Access check: video owner
  if (userId && clip.video.userId === userId) {
    return NextResponse.json(clipToResponse(clip))
  }

  // Access check: active share on the parent video
  if (userId) {
    const currentUser = await db.user.findUnique({ where: { id: userId }, select: { email: true } })
    if (currentUser) {
      const share = await db.videoShare.findFirst({
        where: {
          videoId: clip.videoId,
          sharedWithEmail: currentUser.email,
          isActive: true,
        },
      })
      if (share) {
        return NextResponse.json(clipToResponse(clip))
      }
    }
  }

  // Access check: workspace member
  if (clip.video.workspaceId && userId) {
    const membership = await db.workspaceMember.findFirst({
      where: {
        workspaceId: clip.video.workspaceId,
        userId,
      },
    })
    if (membership) {
      return NextResponse.json(clipToResponse(clip))
    }
  }

  return NextResponse.json({ error: 'Access denied' }, { status: 403 })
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

function clipToResponse(clip: any) {
  return {
    id: clip.id,
    token: clip.token,
    title: clip.title,
    content: clip.content,
    startTime: clip.startTime,
    endTime: clip.endTime,
    createdAt: clip.createdAt,
    video: clip.video,
    user: clip.user,
  }
}