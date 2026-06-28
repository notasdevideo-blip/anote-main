import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

interface AISettings {
  provider: 'ollama' | 'openai-compatible' | 'builtin'
  ollamaUrl: string
  model: string
  systemPrompt: string
  customEndpoint: string
  apiKey: string
}

const VIDEO_SUMMARY_PROMPT =
  'You are a helpful assistant that summarizes video content from transcripts. Provide a clear, well-structured summary that covers the main topics, key points, and takeaways. Use markdown formatting with headers and bullet points when appropriate. Keep it concise but comprehensive. If the transcript is not in English, summarize in the same language as the transcript.'

/**
 * Extract YouTube video transcript/captions without any API key.
 * Strategy:
 * 1. Fetch the video watch page HTML
 * 2. Extract `ytInitialPlayerResponse` which contains caption track URLs
 * 3. Fetch the XML caption file and parse the text
 */
async function extractYouTubeTranscript(
  youtubeId: string
): Promise<{ text: string; language: string }> {
  // Fetch the watch page
  const pageUrl = `https://www.youtube.com/watch?v=${youtubeId}`
  const pageRes = await fetch(pageUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(15000),
  })

  if (!pageRes.ok) {
    throw new Error(`YouTube returned ${pageRes.status}`)
  }

  const html = await pageRes.text()

  // Try to extract captionTracks from ytInitialPlayerResponse
  let captionTracks: Array<{ baseUrl: string; languageCode: string; name?: { simpleText?: string } }> = []

  // Method 1: Direct regex on ytInitialPlayerResponse
  const playerRespMatch = html.match(/ytInitialPlayerResponse\s*=\s*({.+?});\s*<\/script>/s)
  if (playerRespMatch) {
    try {
      const playerResp = JSON.parse(playerRespMatch[1])
      captionTracks =
        playerResp?.captions?.playerCaptionsTracklistRenderer?.captionTracks || []
    } catch {
      // Fall through to other methods
    }
  }

  // Method 2: Look for captionTracks in the full HTML (sometimes in a different JSON blob)
  if (captionTracks.length === 0) {
    const tracksMatch = html.match(/"captionTracks":\s*\[(\{[^\]]+\})\]/s)
    if (tracksMatch) {
      try {
        captionTracks = JSON.parse(`[${tracksMatch[1]}]`)
      } catch {
        // Fall through
      }
    }
  }

  if (captionTracks.length === 0) {
    throw new Error('no_transcript')
  }

  // Prefer English captions, fallback to first available
  const preferred = ['en', 'en-US', 'en-GB']
  let track = captionTracks.find((t) => preferred.includes(t.languageCode))
  if (!track) {
    // Try auto-generated English
    track = captionTracks.find((t) =>
      t.name?.simpleText?.toLowerCase().includes('english')
    )
  }
  if (!track) {
    // Use the first available track
    track = captionTracks[0]
  }

  // Fetch the caption XML/JSON
  // YouTube returns either XML (timedtext) or JSON3 format
  const captionUrl = track.baseUrl
  const captionRes = await fetch(captionUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(15000),
  })

  if (!captionRes.ok) {
    throw new Error(`Caption fetch failed: ${captionRes.status}`)
  }

  const captionText = await captionRes.text()

  // Try JSON3 format first (newer YouTube format)
  if (captionText.trim().startsWith('{')) {
    try {
      const json = JSON.parse(captionText)
      const events = json?.events || []
      const lines: string[] = []
      for (const event of events) {
        if (event.segs) {
          const line = event.segs
            .map((seg: { utf8?: string }) => seg.utf8 || '')
            .join('')
            .replace(/\n/g, ' ')
            .trim()
          if (line && !line.startsWith('[') && line.length > 2) {
            lines.push(line)
          }
        }
      }
      if (lines.length > 0) {
        return { text: lines.join(' '), language: track.languageCode }
      }
    } catch {
      // Fall through to XML parsing
    }
  }

  // XML format (older but still common)
  const textMatches = captionText.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)
  const lines: string[] = []
  for (const m of textMatches) {
    // Decode HTML entities
    const decoded = m[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\n/g, ' ')
      .trim()
    if (decoded && !decoded.startsWith('[') && decoded.length > 1) {
      lines.push(decoded)
    }
  }

  if (lines.length === 0) {
    throw new Error('empty_transcript')
  }

  return { text: lines.join(' '), language: track.languageCode }
}

async function callOllama(
  settings: AISettings,
  userMessage: string
): Promise<string> {
  const url = `${settings.ollamaUrl.replace(/\/+$/, '')}/api/chat`
  const messages: { role: string; content: string }[] = [
    { role: 'system', content: VIDEO_SUMMARY_PROMPT },
    { role: 'user', content: userMessage },
  ]

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.model || 'llama3.1',
      messages,
      stream: false,
      options: { temperature: 0.3, num_predict: 2048 },
    }),
    signal: AbortSignal.timeout(180000),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || `Ollama returned ${res.status}`)
  }

  const data = await res.json()
  return data?.message?.content || ''
}

async function callOpenAICompatible(
  settings: AISettings,
  userMessage: string
): Promise<string> {
  const url = `${settings.customEndpoint.replace(/\/+$/, '')}/v1/chat/completions`
  const messages: { role: string; content: string }[] = [
    { role: 'system', content: VIDEO_SUMMARY_PROMPT },
    { role: 'user', content: userMessage },
  ]

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (settings.apiKey) headers['Authorization'] = `Bearer ${settings.apiKey}`

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: settings.model || 'default',
      messages,
      temperature: 0.3,
      max_tokens: 2048,
    }),
    signal: AbortSignal.timeout(180000),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error?.message || `API returned ${res.status}`)
  }

  const data = await res.json()
  return data?.choices?.[0]?.message?.content || ''
}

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

    // Verify access
    const access = await canAccessVideo(videoId, userId)
    if (!access.allowed) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const video = await db.video.findUnique({
      where: { id: videoId },
      select: { youtubeId: true, title: true },
    })

    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 })
    }

    if (!video.youtubeId) {
      return NextResponse.json(
        { error: 'Video summarization is only available for YouTube videos' },
        { status: 400 }
      )
    }

    // Step 1: Extract transcript
    let transcript: { text: string; language: string }
    try {
      transcript = await extractYouTubeTranscript(video.youtubeId)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed'
      if (msg === 'no_transcript') {
        return NextResponse.json(
          { error: 'This video has no captions/transcript available. Video summarization requires captions to be enabled.' },
          { status: 400 }
        )
      }
      return NextResponse.json(
        { error: `Could not extract transcript: ${msg}` },
        { status: 400 }
      )
    }

    if (!transcript.text || transcript.text.length < 50) {
      return NextResponse.json(
        { error: 'The transcript is too short to summarize.' },
        { status: 400 }
      )
    }

    // Step 2: Summarize with AI
    const body = await request.json()
    const aiSettings: AISettings = body.aiSettings

    const userMessage = `Summarize the following video transcript.\n\nVideo title: ${video.title}\n\nTranscript:\n${transcript.text}`

    let summary = ''

    if (aiSettings?.provider === 'ollama') {
      summary = await callOllama(aiSettings, userMessage)
    } else if (aiSettings?.provider === 'openai-compatible') {
      summary = await callOpenAICompatible(aiSettings, userMessage)
    } else {
      // Built-in fallback
      const ZAI = (await import('z-ai-web-dev-sdk')).default
      const zai = new ZAI()
      const result = await zai.createChatCompletion({
        messages: [
          { role: 'system', content: VIDEO_SUMMARY_PROMPT },
          { role: 'user', content: userMessage },
        ],
      })
      summary =
        typeof result === 'string'
          ? result
          : (result as Record<string, unknown>).content
            ? String((result as Record<string, unknown>).content)
            : JSON.stringify(result)
    }

    if (!summary) {
      return NextResponse.json({ error: 'Empty response from AI' }, { status: 500 })
    }

    return NextResponse.json({
      summary,
      transcriptLanguage: transcript.language,
      transcriptLength: transcript.text.length,
    })
  } catch (error) {
    console.error('Video summarize error:', error)
    const message = error instanceof Error ? error.message : 'Failed to generate video summary'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}