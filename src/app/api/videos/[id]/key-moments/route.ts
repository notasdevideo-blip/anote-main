import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { canAccessVideo } from '@/app/api/lib/can-access-video'
import { YoutubeTranscript } from 'youtube-transcript'
import {
  extractLdJsonChapters,
  parseDescriptionTimestamps,
  keywordExtractFromTranscript,
  fetchOembedDescription,
  semanticExtractFromTranscript,
  type TranscriptItem,
} from '@/lib/key-moments'

const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/

const rateLimit = new Map<string, { count: number; resetAt: number }>()
const RATE_LIMIT_MAX = 10
const RATE_LIMIT_WINDOW = 60_000

function checkRateLimit(userId: string): boolean {
  const now = Date.now()
  const entry = rateLimit.get(userId)
  if (!entry || now > entry.resetAt) {
    rateLimit.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW })
    return true
  }
  if (entry.count >= RATE_LIMIT_MAX) return false
  entry.count++
  return true
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: videoId } = await params
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  if (!checkRateLimit(userId)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const access = await canAccessVideo(videoId, userId, true)
  if (!access.allowed) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 })
  }

  const video = await db.video.findUnique({ where: { id: videoId } })
  if (!video || !video.youtubeId) {
    return NextResponse.json({ error: 'No YouTube ID' }, { status: 400 })
  }

  const youtubeId = video.youtubeId

  if (!YT_ID_RE.test(youtubeId)) {
    return NextResponse.json({ error: 'Invalid YouTube ID' }, { status: 400 })
  }

  try {
    const res = await fetch(
      `https://www.youtube.com/watch?v=${youtubeId}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(10000),
      }
    )

    if (!res.ok) {
      return NextResponse.json({ error: 'Failed to fetch YouTube' }, { status: 502 })
    }

    const html = await res.text()

    let moments = extractLdJsonChapters(html)

    if (moments.length === 0) {
      const description = await fetchOembedDescription(youtubeId)
      moments = parseDescriptionTimestamps(description)
    }

    if (moments.length === 0) {
      try {
        const transcript = await YoutubeTranscript.fetchTranscript(youtubeId)
        const items: TranscriptItem[] = transcript.map(
          (t: { text: string; duration: number; offset: number }) => ({
            text: t.text,
            duration: t.duration,
            offset: t.offset,
          })
        )
        const semantic = await semanticExtractFromTranscript(items)
        moments = semantic ?? keywordExtractFromTranscript(items)
      } catch (err) {
        console.error('Transcript fetch failed', { youtubeId, error: String(err) })
      }
    }

    const source = html.includes('application/ld+json') ? 'chapters'
      : moments.length > 4 ? 'semantic' : 'keyword'

    return NextResponse.json({ moments, source })
  } catch (err) {
    console.error('Failed to extract key moments', { videoId, youtubeId, error: String(err) })
    return NextResponse.json({ error: 'Failed to extract moments' }, { status: 502 })
  }
}
