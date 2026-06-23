import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id, memberId } = await params
  const body = await request.json()
  const { role } = body

  const workspace = await db.workspace.findUnique({ where: { id } })
  if (!workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
  }

  // Only owner can change roles
  if (workspace.ownerId !== userId) {
    return NextResponse.json({ error: 'Only the owner can change roles' }, { status: 403 })
  }

  const member = await db.workspaceMember.findUnique({
    where: { id: memberId },
  })
  if (!member || member.workspaceId !== id) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }

  // Cannot change owner's role
  if (member.userId === workspace.ownerId) {
    return NextResponse.json({ error: 'Cannot change the owner\'s role' }, { status: 400 })
  }

  const validRoles = ['admin', 'member']
  if (!validRoles.includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
  }

  const updated = await db.workspaceMember.update({
    where: { id: memberId },
    data: { role },
    include: { user: { select: { id: true, name: true, email: true } } },
  })

  return NextResponse.json(updated)
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id, memberId } = await params

  const workspace = await db.workspace.findUnique({ where: { id } })
  if (!workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
  }

  // Owner or admin can remove, or user can remove themselves
  const member = await db.workspaceMember.findUnique({
    where: { id: memberId },
  })
  if (!member || member.workspaceId !== id) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }

  const isRemover = workspace.ownerId === userId
  const isAdmin = !isRemover && await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: id, userId } },
  }).then(m => m?.role === 'admin')
  const isSelf = member.userId === userId

  if (!isRemover && !isAdmin && !isSelf) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 })
  }

  // Cannot remove the owner
  if (member.userId === workspace.ownerId) {
    return NextResponse.json({ error: 'Cannot remove the owner' }, { status: 400 })
  }

  // Admin cannot remove another admin (only owner can)
  if (isAdmin && !isRemover && member.role === 'admin') {
    return NextResponse.json({ error: 'Only the owner can remove admins' }, { status: 403 })
  }

  await db.workspaceMember.delete({ where: { id: memberId } })
  return NextResponse.json({ success: true })
}