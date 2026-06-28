import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

const SYSTEM_PROMPT = `You are a knowledgeable AI assistant that creates comprehensive video summaries. Your summary should:

1. **Overview**: Provide a concise but informative overview of what the video covers (3-4 sentences), inferring context from the title.

2. **Key Themes**: Identify and explain the main themes or topics based on the title and any available annotations.

3. **Annotation Insights**: If annotations are provided, synthesize them into meaningful insights — group related annotations together, highlight recurring patterns, and extract the most important takeaways.

4. **Summary of Timestamped Notes**: If annotations exist, organize them chronologically or thematically to give a structured walkthrough of the video's content as captured by viewers.

5. **Key Takeaways**: Provide 3-5 actionable or notable takeaways.

Use markdown formatting for clarity (## headers, bullet points, **bold** text). Be thorough and insightful. If only a title is available (no annotations), provide your best analysis based on the title alone, clearly noting the limitations.`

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
      db.video.findUnique({
        where: { id: videoId },
        select: { title: true, youtubeId: true },
      }),
      db.annotation.findMany({
        where: { videoId },
        orderBy: { timestamp: 'asc' },
        select: {
          content: true,
          timestamp: true,
          endTime: true,
          category: true,
          createdAt: true,
        },
      }),
    ])

    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 })
    }

    // Build the user message from title + annotations
    let userMessage = `## Video Information\n`
    userMessage += `**Title**: ${video.title}\n`
    if (video.youtubeId) {
      userMessage += `**YouTube ID**: ${video.youtubeId}\n`
    }

    if (annotations.length > 0) {
      userMessage += `\n## Viewer Annotations (${annotations.length} total)\n\n`

      // Group annotations by category if categories exist
      const withCategory = annotations.filter((a) => a.category)
      const withoutCategory = annotations.filter((a) => !a.category)

      if (withCategory.length > 0) {
        const categoryGroups = new Map<string, typeof annotations>()
        for (const a of withCategory) {
          const cat = a.category!
          if (!categoryGroups.has(cat)) categoryGroups.set(cat, [])
          categoryGroups.get(cat)!.push(a)
        }

        for (const [category, items] of categoryGroups) {
          userMessage += `### Category: ${category}\n`
          for (const a of items) {
            const mins = Math.floor(a.timestamp / 60)
            const secs = Math.floor(a.timestamp % 60)
            const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`
            const endStr = a.endTime ? ` → ${Math.floor(a.endTime / 60)}:${Math.floor(a.endTime % 60).toString().padStart(2, '0')}` : ''
            userMessage += `- [${timeStr}${endStr}] ${a.content}\n`
          }
          userMessage += '\n'
        }
      }

      if (withoutCategory.length > 0) {
        userMessage += `### General Notes\n`
        for (const a of withoutCategory) {
          const mins = Math.floor(a.timestamp / 60)
          const secs = Math.floor(a.timestamp % 60)
          const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`
          const endStr = a.endTime ? ` → ${Math.floor(a.endTime / 60)}:${Math.floor(a.endTime % 60).toString().padStart(2, '0')}` : ''
          userMessage += `- [${timeStr}${endStr}] ${a.content}\n`
        }
        userMessage += '\n'
      }

      // Add chronological timeline
      userMessage += `### Chronological Timeline\n`
      for (const a of annotations) {
        const mins = Math.floor(a.timestamp / 60)
        const secs = Math.floor(a.timestamp % 60)
        const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`
        const catTag = a.category ? `[${a.category}] ` : ''
        userMessage += `${timeStr} - ${catTag}${a.content}\n`
      }
    } else {
      userMessage += `\nNo annotations have been created for this video yet. Please provide a comprehensive analysis based on the video title alone, noting what topics and themes the title suggests.`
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
    console.error('Video AI summary error:', error)
    const message = error instanceof Error ? error.message : 'Failed to generate summary'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}