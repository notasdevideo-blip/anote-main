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
  const { content, timestamp, category } = body

  const annotation = await db.annotation.updateMany({
    where: { id, userId },
    data: {
      ...(content !== undefined && { content }),
      ...(timestamp !== undefined && { timestamp }),
      ...(category !== undefined && { category }),
    },
  })

  if (annotation.count === 0) {
    return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
  }

  const updated = await db.annotation.findUnique({ where: { id } })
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

  const annotation = await db.annotation.deleteMany({ where: { id, userId } })

  if (annotation.count === 0) {
    return NextResponse.json({ error: 'Annotation not found' }, { status: 404 })
  }

  return NextResponse.json({ success: true })
}