import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const workspaces = await db.workspace.findMany({
    where: {
      OR: [
        { ownerId: userId },
        { members: { some: { userId } } },
      ],
    },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      _count: { select: { members: true, videos: true } },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return NextResponse.json(workspaces)
}

export async function POST(request: Request) {
  const userId = request.headers.get('x-user-id')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { name, description } = body

  if (!name?.trim()) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  }

  const workspace = await db.workspace.create({
    data: {
      name: name.trim(),
      description: description?.trim() || '',
      ownerId: userId,
      members: {
        create: {
          userId,
          role: 'owner',
        },
      },
    },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      _count: { select: { members: true, videos: true } },
    },
  })

  return NextResponse.json(workspace, { status: 201 })
}