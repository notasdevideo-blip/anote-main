import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

const SYSTEM_PROMPT = `You are an AI assistant that provides clear, well-structured summaries of video content based on the video title and user annotations. Your summary should:
1. Provide a concise overview of the video topic (2-3 sentences)
2. Extract and highlight the key points discussed in the annotations
3. Organize the content into logical themes or sections
4. Keep the summary informative yet concise

Use markdown formatting for clarity (headers, bullet points, bold text where appropriate). Do not fabricate information — only summarize what is provided in the title and annotations.`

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

    const access = await canAccessVideo(videoId, userId)
    if (!access.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Fetch video and annotations in parallel
    const [video, annotations] = await Promise.all([
      db.video.findUnique({ where: { id: videoId }, select: { title: true } }),
      db.annotation.findMany({
        where: { videoId },
        orderBy: { timestamp: 'asc' },
      }),
    ])

    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 })
    }

    // Build the user message from title + annotations
    let userMessage = `Video title: ${video.title}\n\n`

    if (annotations.length > 0) {
      userMessage += `The following annotations were created by viewers while watching this video:\n\n`
      userMessage += annotations
        .map((a) => {
          const mins = Math.floor(a.timestamp / 60)
          const secs = Math.floor(a.timestamp % 60)
          const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`
          return `[${timeStr}] ${a.content}`
        })
        .join('\n')

      userMessage += `\n\nTotal annotations: ${annotations.length}`
    } else {
      userMessage += `No annotations have been created for this video yet. Please provide a brief overview based on the video title alone.`
    }

    // Always use built-in InvokeLLM (z-ai-web-dev-sdk)
    const ZAI = (await import('z-ai-web-dev-sdk')).default
    const zai = new ZAI()
    const result = await zai.createChatCompletion({
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
    })

    const summary =
      typeof result === 'string'
        ? result
        : (result as Record<string, unknown>).content
          ? String((result as Record<string, unknown>).content)
          : JSON.stringify(result)

    if (!summary) {
      return NextResponse.json({ error: 'Empty response from AI' }, { status: 500 })
    }

    return NextResponse.json({ summary, annotationCount: annotations.length })
  } catch (error) {
    console.error('AI panel summary error:', error)
    const message = error instanceof Error ? error.message : 'Failed to generate summary'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}