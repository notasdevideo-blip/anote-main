import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const folders = await db.folder.findMany({
    where: { userId },
    include: {
      _count: { select: { videos: true } },
    },
    orderBy: { sortOrder: 'asc' },
  })

  return NextResponse.json(folders)
}

export async function POST(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { name, color } = body

  if (!name?.trim()) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  }

  // Get max sortOrder for the user
  const maxSort = await db.folder.findFirst({
    where: { userId },
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  })

  const folder = await db.folder.create({
    data: {
      name: name.trim(),
      color: color || 'violet',
      sortOrder: (maxSort?.sortOrder ?? -1) + 1,
      userId,
    },
    include: { _count: { select: { videos: true } } },
  })

  return NextResponse.json(folder, { status: 201 })
}