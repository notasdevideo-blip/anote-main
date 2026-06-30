import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { logActivity } from '@/app/api/lib/log-activity'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: annotationId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  // Verify the annotation exists and the user has access
  const annotation = await db.annotation.findUnique({
    where: { id: annotationId },
    include: {
      video: { select: { userId: true } },
    },
  })

  if (!annotation) {
    return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
  }

  const user = await db.user.findUnique({ where: { id: userId } })
  let hasAccess = annotation.userId === userId || annotation.video.userId === userId
  if (!hasAccess && user) {
    const share = await db.videoShare.findFirst({
      where: { videoId: annotation.videoId, sharedWithEmail: user.email, isActive: true },
      select: { id: true },
    })
    hasAccess = !!share
  }
  // Check workspace membership access
  if (!hasAccess && userId) {
    const video = await db.video.findUnique({
      where: { id: annotation.videoId },
      select: { workspaceId: true },
    })
    if (video?.workspaceId) {
      const wsMember = await db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: video.workspaceId, userId } },
      })
      hasAccess = !!wsMember
      // Also check if user is the workspace owner (owner is not always a member)
      if (!hasAccess) {
        const ws = await db.workspace.findUnique({ where: { id: video.workspaceId } })
        hasAccess = ws?.ownerId === userId
      }
    }
  }

  if (!hasAccess) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  const comments = await db.comment.findMany({
    where: { annotationId },
    include: {
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'asc' },
  })

  // Build threaded structure: top-level comments with nested replies
  const commentMap = new Map(comments.map((c) => [c.id, { ...c, replies: [] as typeof comments }]))
  const threaded: typeof comments = []

  for (const comment of comments) {
    const entry = commentMap.get(comment.id)!
    if (comment.parentId && commentMap.has(comment.parentId)) {
      commentMap.get(comment.parentId)!.replies.push(entry)
    } else {
      threaded.push(entry)
    }
  }

  return NextResponse.json(threaded)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: annotationId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { content, parentId } = body

  if (!content || typeof content !== 'string' || content.trim().length === 0) {
    return NextResponse.json({ error: 'Comment content is required' }, { status: 400 })
  }

  // Validate parentId if provided
  if (parentId) {
    const parentComment = await db.comment.findFirst({
      where: { id: parentId, annotationId },
    })
    if (!parentComment) {
      return NextResponse.json({ error: 'Parent comment not found' }, { status: 400 })
    }
  }

  const annotation = await db.annotation.findUnique({
    where: { id: annotationId },
    select: { id: true, videoId: true, userId: true, video: { select: { userId: true } } },
  })

  if (!annotation) {
    return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
  }

  // Check access permission
  const user = await db.user.findUnique({ where: { id: userId } })
  const isOwner = annotation.video.userId === userId
  const isAnnotationAuthor = annotation.userId === userId
  let hasShare = false
  if (!isOwner && !isAnnotationAuthor && user) {
    const share = await db.videoShare.findFirst({
      where: {
        videoId: annotation.videoId,
        sharedWithEmail: user.email,
        isActive: true,
      },
      select: { id: true },
    })
    hasShare = !!share
  }

  // Check workspace membership access
  let hasWorkspaceAccess = false
  if (!isOwner && !isAnnotationAuthor && !hasShare) {
    const video = await db.video.findUnique({
      where: { id: annotation.videoId },
      select: { workspaceId: true },
    })
    if (video?.workspaceId) {
      const wsMember = await db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: video.workspaceId, userId } },
      })
      hasWorkspaceAccess = !!wsMember
      if (!hasWorkspaceAccess) {
        const ws = await db.workspace.findUnique({ where: { id: video.workspaceId } })
        hasWorkspaceAccess = ws?.ownerId === userId
      }
    }
  }

  if (!isOwner && !isAnnotationAuthor && !hasShare && !hasWorkspaceAccess) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  const comment = await db.comment.create({
    data: {
      content: content.trim(),
      annotationId,
      userId,
      parentId: parentId || null,
    },
    include: {
      user: { select: { id: true, name: true } },
    },
  })

  // Log activity
  const commenter = await db.user.findUnique({ where: { id: userId }, select: { name: true } })
  await logActivity(userId, 'addedComment', `${commenter?.name || 'Someone'} commented`, annotation.videoId)

  // Parse @mentions and create notifications (batched)
  const mentionMatches = content.match(/@(\w[\w.-]*\w|\w)/g)
  if (mentionMatches) {
    const mentionedNames = mentionMatches.map((m) => m.slice(1).toLowerCase())
    const allUsers = await db.user.findMany({
      where: { id: { not: userId } },
      select: { id: true, name: true, email: true },
    })
    const userByName = new Map(allUsers.map((u) => [u.name.toLowerCase(), u]))
    const userByEmailPrefix = new Map(allUsers.map((u) => [u.email.split('@')[0].toLowerCase(), u]))
    const notifications: Array<{ userId: string; type: string; title: string; body: string; link: string }> = []
    for (const mentionedName of mentionedNames) {
      const mentionedUser = userByName.get(mentionedName) ?? userByEmailPrefix.get(mentionedName)
      if (mentionedUser) {
        notifications.push({
          userId: mentionedUser.id,
          type: 'mention',
          title: `${commenter?.name || 'Someone'} mentioned you`,
          body: content.trim().slice(0, 200),
          link: `/annotate?annotation=${annotationId}`,
        })
      }
    }
    if (annotation.userId !== userId) {
      const author = allUsers.find((u) => u.id === annotation.userId)
      const alreadyNotified = author && mentionedNames.some((m) =>
        author.name.toLowerCase() === m || author.email.toLowerCase().startsWith(m)
      )
      if (!alreadyNotified) {
        notifications.push({
          userId: annotation.userId,
          type: 'comment',
          title: `${commenter?.name || 'Someone'} commented on your annotation`,
          body: content.trim().slice(0, 200),
          link: `/annotate?annotation=${annotationId}`,
        })
      }
    }
    if (notifications.length > 0) {
      await db.notification.createMany({ data: notifications })
    }
  }

  return NextResponse.json(comment, { status: 201 })
}