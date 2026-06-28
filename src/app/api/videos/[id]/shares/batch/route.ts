import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  const body = await req.json()
  const { emails, permission = 'view' } = body

  if (!Array.isArray(emails) || emails.length === 0) {
    return NextResponse.json({ error: 'emails array is required' }, { status: 400 })
  }

  if (emails.length > 50) {
    return NextResponse.json({ error: 'Maximum 50 emails per batch' }, { status: 400 })
  }

  if (permission !== 'view' && permission !== 'edit') {
    return NextResponse.json({ error: 'Permission must be "view" or "edit"' }, { status: 400 })
  }

  // Validate all emails look like emails
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const normalizedEmails = emails.map((e: string) => e.trim().toLowerCase())
  const invalid = normalizedEmails.filter((e: string) => !emailRegex.test(e))
  if (invalid.length > 0) {
    return NextResponse.json(
      { error: `Invalid email(s): ${invalid.slice(0, 3).join(', ')}${invalid.length > 3 ? ` and ${invalid.length - 3} more` : ''}` },
      { status: 400 }
    )
  }

  // Deduplicate
  const uniqueEmails = [...new Set(normalizedEmails as string[])]

  const video = await db.video.findFirst({ where: { id: videoId, userId } })
  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 })
  }

  // Fetch existing active shares for this video to avoid duplicates
  const existingShares = await db.videoShare.findMany({
    where: { videoId, isActive: true },
    select: { sharedWithEmail: true, id: true, permission: true },
  })
  const existingMap = new Map(existingShares.map((s) => [s.sharedWithEmail, s]))

  const crypto = await import('crypto')
  const results: Array<{
    email: string
    status: 'created' | 'updated' | 'skipped'
    share?: {
      id: string
      token: string
      sharedWithEmail: string
      permission: string
      createdAt: string
    }
  }> = []

  for (const email of uniqueEmails) {
    const existing = existingMap.get(email)
    if (existing) {
      if (existing.permission !== permission) {
        // Update permission
        const updated = await db.videoShare.update({
          where: { id: existing.id },
          data: { permission },
          select: { id: true, token: true, sharedWithEmail: true, permission: true, createdAt: true },
        })
        results.push({ email, status: 'updated', share: updated })
      } else {
        results.push({ email, status: 'skipped' })
      }
    } else {
      // Create new share
      const token = crypto.randomBytes(16).toString('hex')
      const share = await db.videoShare.create({
        data: {
          token,
          videoId,
          ownerId: userId,
          sharedWithEmail: email,
          permission,
        },
        select: { id: true, token: true, sharedWithEmail: true, permission: true, createdAt: true },
      })
      results.push({ email, status: 'created', share })
    }
  }

  const created = results.filter((r) => r.status === 'created').length
  const updated = results.filter((r) => r.status === 'updated').length
  const skipped = results.filter((r) => r.status === 'skipped').length

  return NextResponse.json({
    results,
    summary: { created, updated, skipped, total: results.length },
  })
}