import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      _count: { select: { videos: true, annotations: true } },
    },
  })

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  return NextResponse.json(user)
}

export async function PUT(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { name, bio, avatar } = body

  const user = await db.user.update({
    where: { id: userId },
    data: { name, bio, avatar },
  })

  return NextResponse.json(user)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { email, name } = body

  const existing = await db.user.findUnique({ where: { email } })
  if (existing) {
    return NextResponse.json(existing)
  }

  const user = await db.user.create({
    data: { email, name: name || email.split('@')[0] },
  })

  return NextResponse.json(user, { status: 201 })
}