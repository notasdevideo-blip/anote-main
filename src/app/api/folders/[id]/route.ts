import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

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
  const { name, color, sortOrder } = body

  const folder = await db.folder.updateMany({
    where: { id, userId },
    data: {
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(color !== undefined ? { color } : {}),
      ...(sortOrder !== undefined ? { sortOrder } : {}),
    },
  })

  if (folder.count === 0) {
    return NextResponse.json({ error: 'Folder not found' }, { status: 404 })
  }

  const updated = await db.folder.findUnique({
    where: { id },
    include: { _count: { select: { videos: true } } },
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

  // Videos in this folder will have folderId set to null via onDelete: SetNull
  const folder = await db.folder.deleteMany({ where: { id, userId } })

  if (folder.count === 0) {
    return NextResponse.json({ error: 'Folder not found' }, { status: 404 })
  }

  return NextResponse.json({ success: true })
}