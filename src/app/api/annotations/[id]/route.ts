import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

async function canEditAnnotation(annotationId: string, userId: string): Promise<boolean> {
  const annotation = await db.annotation.findUnique({
    where: { id: annotationId },
    select: { userId: true },
  })
  if (!annotation) return false

  // Only the annotation owner can edit/delete their own annotations
  return annotation.userId === userId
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