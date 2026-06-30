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

  const { randomBytes } = await import('crypto')

  const toCreate = uniqueEmails.filter((e) => !existingMap.has(e))
  const toUpdate = uniqueEmails.filter((e) => existingMap.has(e) && existingMap.get(e)!.permission !== permission)
  const skipped = uniqueEmails.filter((e) => existingMap.has(e) && existingMap.get(e)!.permission === permission)

  // Batch create new shares
  if (toCreate.length > 0) {
    const tokens = toCreate.map(() => randomBytes(16).toString('hex'))
    await db.videoShare.createMany({
      data: toCreate.map((email, i) => ({
        token: tokens[i],
        videoId,
        ownerId: userId,
        sharedWithEmail: email,
        permission,
      })),
    })
  }

  // Batch update permission changes
  if (toUpdate.length > 0) {
    await db.videoShare.updateMany({
      where: { videoId, isActive: true, sharedWithEmail: { in: toUpdate } },
      data: { permission },
    })
  }

  // Refetch all shares to return full data
  const allShares = await db.videoShare.findMany({
    where: { videoId },
    select: { id: true, token: true, sharedWithEmail: true, permission: true, createdAt: true },
  })
  const sharesMap = new Map(allShares.map((s) => [s.sharedWithEmail, s]))

  const results = uniqueEmails.map((email) => {
    const share = sharesMap.get(email)
    if (!share) return { email, status: 'skipped' as const }
    const status = existingMap.has(email) && existingMap.get(email)!.permission !== permission ? 'updated' as const : 'created' as const
    return { email, status, share: { ...share, createdAt: share.createdAt.toISOString() } }
  })

  const createdCount = results.filter((r) => r.status === 'created').length
  const updatedCount = results.filter((r) => r.status === 'updated').length

  return NextResponse.json({
    results,
    summary: { created: createdCount, updated: updatedCount, skipped: skipped.length, total: results.length },
  })
}