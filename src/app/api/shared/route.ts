import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  // Find all active shares where the current user's email matches
  const shares = await db.videoShare.findMany({
    where: { sharedWithEmail: user.email, isActive: true },
    include: {
      video: {
        include: {
          _count: { select: { annotations: true } },
          user: { select: { id: true, name: true } },
        },
      },
      owner: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(shares)
}