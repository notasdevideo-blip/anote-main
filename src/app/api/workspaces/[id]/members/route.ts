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

  const members = await db.workspaceMember.findMany({
    where: { workspaceId: id },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'asc' },
  })

  return NextResponse.json(members)
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json()
  const { email, role } = body

  if (!email?.trim()) {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 })
  }

  const workspace = await db.workspace.findUnique({ where: { id } })
  if (!workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
  }

  // Check if inviter is owner or admin
  if (workspace.ownerId !== userId) {
    const inviter = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: id, userId } },
    })
    if (!inviter || inviter.role === 'member') {
      return NextResponse.json({ error: 'Only owners and admins can invite' }, { status: 403 })
    }
  }

  // Find or create user by email
  const normalizedEmail = email.trim().toLowerCase()
  let user = await db.user.findUnique({ where: { email: normalizedEmail } })

  if (!user) {
    // Auto-create user with a generated name
    const uid = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)
    user = await db.user.create({
      data: {
        id: uid,
        email: normalizedEmail,
        name: `User ${normalizedEmail.split('@')[0]}`,
      },
    })
  }

  // Check if already a member
  const existing = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: id, userId: user.id } },
  })
  if (existing) {
    return NextResponse.json({ error: 'User is already a member' }, { status: 409 })
  }

  const validRoles = ['admin', 'member']
  const memberRole = validRoles.includes(role) ? role : 'member'

  const member = await db.workspaceMember.create({
    data: {
      workspaceId: id,
      userId: user.id,
      role: memberRole,
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  })

  return NextResponse.json(member, { status: 201 })
}