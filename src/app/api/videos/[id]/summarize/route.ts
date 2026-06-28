import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { formatTimestamp } from '@/lib/api'
import { canAccessVideo } from '@/app/api/lib/can-access-video'

interface AISettings {
  provider: 'ollama' | 'openai-compatible' | 'builtin'
  ollamaUrl: string
  model: string
  systemPrompt: string
  customEndpoint: string
  apiKey: string
}

const DEFAULT_SYSTEM_PROMPT =
  'You are a helpful assistant that summarizes video annotations concisely. Provide a clear, well-structured summary highlighting the key points discussed in the annotations.'

/**
 * Call an Ollama model (local open-source LLMs like Llama 3, Mistral, Gemma, etc.)
 * Uses the /api/chat endpoint which is compatible with OpenAI's chat format.
 */
async function callOllama(
  settings: AISettings,
  userMessage: string
): Promise<string> {
  const url = `${settings.ollamaUrl.replace(/\/+$/, '')}/api/chat`

  const messages: { role: string; content: string }[] = []
  if (settings.systemPrompt || DEFAULT_SYSTEM_PROMPT) {
    messages.push({ role: 'system', content: settings.systemPrompt || DEFAULT_SYSTEM_PROMPT })
  }
  messages.push({ role: 'user', content: userMessage })

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.model || 'llama3.1',
      messages,
      stream: false,
      options: { temperature: 0.3, num_predict: 1024 },
    }),
    signal: AbortSignal.timeout(120000),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || `Ollama returned ${res.status}`)
  }

  const data = await res.json()
  return data?.message?.content || ''
}

/**
 * Call any OpenAI-compatible endpoint (LM Studio, vLLM, text-generation-webui, etc.)
 */
async function callOpenAICompatible(
  settings: AISettings,
  userMessage: string
): Promise<string> {
  const url = `${settings.customEndpoint.replace(/\/+$/, '')}/v1/chat/completions`

  const messages: { role: string; content: string }[] = []
  if (settings.systemPrompt || DEFAULT_SYSTEM_PROMPT) {
    messages.push({ role: 'system', content: settings.systemPrompt || DEFAULT_SYSTEM_PROMPT })
  }
  messages.push({ role: 'user', content: userMessage })

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (settings.apiKey) headers['Authorization'] = `Bearer ${settings.apiKey}`

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: settings.model || 'default',
      messages,
      temperature: 0.3,
      max_tokens: 1024,
    }),
    signal: AbortSignal.timeout(120000),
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

    const userMessage = `Summarize these video annotations concisely:\n\n${annotationText}`

    // Read AI settings from request body
    const body = await request.json()
    const aiSettings: AISettings = body.aiSettings

    let summary = ''

    if (aiSettings?.provider === 'ollama') {
      summary = await callOllama(aiSettings, userMessage)
    } else if (aiSettings?.provider === 'openai-compatible') {
      summary = await callOpenAICompatible(aiSettings, userMessage)
    } else {
      // Built-in fallback: use z-ai-web-dev-sdk
      const ZAI = (await import('z-ai-web-dev-sdk')).default
      const zai = new ZAI()
      const result = await zai.createChatCompletion({
        messages: [{ role: 'user', content: userMessage }],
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

    return NextResponse.json({ summary })
  } catch (error) {
    console.error('AI summary error:', error)
    const message = error instanceof Error ? error.message : 'Failed to generate summary'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}