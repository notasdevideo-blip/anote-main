import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'
import { formatTimestamp } from '@/lib/api'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

const zai = new ZAI()

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get('x-user-id')
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: videoId } = await params

    // Verify user has access to this video
    const access = await canAccessVideo(videoId, userId)
    if (!access.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const annotations = await db.annotation.findMany({
      where: { videoId },
      orderBy: { timestamp: 'asc' },
    })

    if (annotations.length === 0) {
      return NextResponse.json({ error: 'no_annotations' }, { status: 400 })
    }

    const annotationText = annotations
      .map((a) => `[${formatTimestamp(a.timestamp)}] ${a.content}`)
      .join('\n')

    const result = await zai.createChatCompletion({
      messages: [
        {
          role: 'user',
          content: `Summarize these video annotations concisely:\n\n${annotationText}`,
        },
      ],
    })

    const summary =
      typeof result === 'string'
        ? result
        : (result as Record<string, unknown>).content
          ? String((result as Record<string, unknown>).content)
          : JSON.stringify(result)

    return NextResponse.json({ summary })
  } catch (error) {
    console.error('AI summary error:', error)
    return NextResponse.json({ error: 'Failed to generate summary' }, { status: 500 })
  }
}