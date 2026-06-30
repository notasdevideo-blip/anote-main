export interface KeyMoment {
  title: string
  timestamp: number
  endTimestamp: number | null
}

export interface TranscriptItem {
  text: string
  duration: number
  offset: number
}

export function parseTimestamp(str: string): number | null {
  const trimmed = str.trim()

  const handlers: { re: RegExp; parse: (m: RegExpMatchArray) => number | null }[] = [
    {
      re: /^(\d+):(\d+)$/,
      parse: (m) => {
        const sec = parseInt(m[2], 10)
        if (sec >= 60) return null
        return parseInt(m[1], 10) * 60 + sec
      },
    },
    {
      re: /^(\d+):(\d+):(\d+)$/,
      parse: (m) => {
        const min = parseInt(m[2], 10)
        const sec = parseInt(m[3], 10)
        if (min >= 60 || sec >= 60) return null
        return parseInt(m[1], 10) * 3600 + min * 60 + sec
      },
    },
    {
      re: /^(\d+)h(\d+)m(\d+)s$/,
      parse: (m) => parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3], 10),
    },
    {
      re: /^(\d+)m(\d+)s$/,
      parse: (m) => parseInt(m[1], 10) * 60 + parseInt(m[2], 10),
    },
    {
      re: /^(\d+)s$/,
      parse: (m) => parseInt(m[1], 10),
    },
  ]

  for (const { re, parse } of handlers) {
    const m = trimmed.match(re)
    if (!m) continue
    return parse(m)
  }
  return null
}

export function extractLdJsonChapters(html: string): KeyMoment[] {
  const ldMatch = html.match(
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i
  )
  if (!ldMatch) return []

  try {
    const data = JSON.parse(ldMatch[1])
    const hasPart = data?.hasPart
    if (!Array.isArray(hasPart)) return []

    return hasPart
      .filter((item: Record<string, unknown>) => item['@type'] === 'Clip')
      .map((item: Record<string, unknown>) => ({
        title: String(item.name || ''),
        timestamp: Number(item.startOffset) || 0,
        endTimestamp: typeof item.endOffset === 'number' ? item.endOffset : null,
      }))
      .filter((m: KeyMoment) => m.timestamp > 0 && m.title)
  } catch {
    return []
  }
}

export function parseDescriptionTimestamps(description: string): KeyMoment[] {
  const lines = description.split('\n')
  const moments: KeyMoment[] = []

  for (const line of lines) {
    const trimmed = line.trim()
    const match = trimmed.match(
      /^(?:.*?\s)?(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—:]\s*(.+)$/
    )
    if (match) {
      const ts = parseTimestamp(match[1])
      const title = match[2].trim()
      if (ts !== null && title) {
        moments.push({ title, timestamp: ts, endTimestamp: null })
      }
    }
  }

  return moments
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb)
  return denom === 0 ? 0 : dot / denom
}

export function meanEmbedding(vectors: number[][]): number[] {
  const dim = vectors[0].length
  const mean = new Array(dim).fill(0)
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) mean[i] += v[i] / vectors.length
  }
  return mean
}

const TRANSITION_PHRASES = [
  "let's talk about", 'let me talk about', 'let me explain',
  'moving on', 'next up', 'next we', 'now let', 'now we',
  'another important', 'first of all', 'first up', 'finally',
  'the next', 'one more', 'key point', 'important thing',
  'what about', 'one thing', 'the thing is', 'the question is',
  "let's move", "let's go over", "let's discuss",
  'vamos falar', 'vamos ver', 'agora vamos', 'outro ponto',
  'primeiro', 'segundo', 'finalmente', 'importante',
  'o pr\u00f3ximo', 'a seguir', 'em seguida',
]

function cleanTitle(text: string, maxWords = 8): string {
  // Remove common transition phrases from the start of the title
  const cleaned = text
    .replace(/^(let's talk about|let me talk about|let me explain|moving on|next up|next we|now let|now we|another important|first of all|first up|finally|the next|one more|key point|important thing|what about|one thing|the thing is|the question is|let's move|let's go over|let's discuss|vamos falar|vamos ver|agora vamos|outro ponto|primeiro|segundo|finalmente|importante|o próximo|a seguir|em seguida)\s+/i, '')
    .trim()
  const words = cleaned.split(/\s+/).slice(0, maxWords)
  if (words.length === 0) return text.slice(0, 80)
  let title = words.join(' ')
  title = title.charAt(0).toUpperCase() + title.slice(1)
  return title.length > 80 ? title.slice(0, 77) + '...' : title
}

function buildWindows(
  items: TranscriptItem[],
  windowSize: number
): { start: number; end: number; text: string }[] {
  const totalDuration = items[items.length - 1].offset + items[items.length - 1].duration
  const windows: { start: number; end: number; text: string }[] = []
  let currentStart = 0
  let currentText = ''

  for (const item of items) {
    if (item.offset >= currentStart + windowSize) {
      windows.push({
        start: currentStart,
        end: item.offset,
        text: currentText.replace(/\s+/g, ' ').trim(),
      })
      currentStart = Math.floor(item.offset / windowSize) * windowSize
      currentText = item.text + ' '
    } else {
      currentText += item.text + ' '
    }
  }
  if (currentText.trim()) {
    windows.push({
      start: currentStart,
      end: totalDuration,
      text: currentText.replace(/\s+/g, ' ').trim(),
    })
  }
  return windows
}

export function keywordExtractFromTranscript(
  items: TranscriptItem[],
  minGap = 30
): KeyMoment[] {
  if (items.length === 0) return []

  const totalDuration = items[items.length - 1].offset + items[items.length - 1].duration

  // Adaptive window size: larger for longer videos
  const windowSize = totalDuration > 600 ? 60 : totalDuration > 300 ? 45 : 30
  const windows = buildWindows(items, windowSize)

  const found: KeyMoment[] = []
  for (const w of windows) {
    const lowerText = w.text.toLowerCase()
    const matching = TRANSITION_PHRASES.some((p) => lowerText.includes(p))
    if (matching) {
      const title = cleanTitle(w.text, 10)
      const tooClose = found.some(
        (m) => Math.abs(m.timestamp - w.start) < minGap
      )
      if (!tooClose) {
        found.push({
          title,
          timestamp: w.start,
          endTimestamp: null,
        })
      }
    }
  }

  if (found.length === 0) {
    const segmentCount = Math.min(8, Math.max(3, Math.floor(totalDuration / 60)))
    const gap = totalDuration / segmentCount
    for (let i = 1; i < segmentCount; i++) {
      const ts = Math.round(i * gap)
      const closest = items.find((item) => Math.abs(item.offset - ts) < 10)
      const title = closest
        ? cleanTitle(closest.text, 8)
        : `Segment ${i}`
      found.push({
        title,
        timestamp: ts,
        endTimestamp: null,
      })
    }
  }

  return found
}

export async function fetchOembedDescription(
  youtubeId: string
): Promise<string> {
  try {
    const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Anote/1.0' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return ''
    const data = await res.json()
    return data.description || ''
  } catch (err) {
    console.error('OEmbed fetch failed', { youtubeId, error: String(err) })
    return ''
  }
}

const HF_MODEL = 'sentence-transformers/all-MiniLM-L6-v2'

async function fetchEmbeddings(texts: string[]): Promise<number[][] | null> {
  if (texts.length === 0) return null
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    const apiKey = process.env.HUGGINGFACE_API_KEY
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`

    const res = await fetch(
      `https://api-inference.huggingface.co/models/${HF_MODEL}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ inputs: texts }),
        signal: AbortSignal.timeout(15000),
      }
    )
    if (!res.ok) return null
    const data = await res.json()
    if (!Array.isArray(data) || data.length !== texts.length) return null
    return data as number[][]
  } catch (err) {
    console.error('HF embedding fetch failed', { error: String(err) })
    return null
  }
}

export async function semanticExtractFromTranscript(
  items: TranscriptItem[]
): Promise<KeyMoment[] | null> {
  if (items.length < 5) return null

  const totalDuration = items[items.length - 1].offset + items[items.length - 1].duration

  // Adaptive window size: smaller for short videos, larger for long ones
  const windowSize = totalDuration > 600 ? 30 : totalDuration > 300 ? 25 : 20
  const windows = buildWindows(items, windowSize)

  const validWindows = windows.filter((w) => w.text.split(' ').length >= 3)
  if (validWindows.length < 3) return null

  const texts = validWindows.map((w) => w.text)

  const embeddings = await fetchEmbeddings(texts)
  if (!embeddings) return null

  const boundaries: { index: number; score: number }[] = []
  for (let i = 1; i < embeddings.length; i++) {
    const sim = cosineSimilarity(embeddings[i - 1], embeddings[i])
    boundaries.push({ index: i, score: 1 - sim })
  }

  boundaries.sort((a, b) => b.score - a.score)

  // Adaptive max moments based on video length
  const maxMoments = totalDuration > 600 ? 8 : totalDuration > 300 ? 6 : 4
  const minGapWindows = 2
  const selected: number[] = []
  for (const b of boundaries) {
    if (selected.length >= maxMoments) break
    const tooClose = selected.some((s) => Math.abs(s - b.index) < minGapWindows)
    if (!tooClose) selected.push(b.index)
  }
  selected.sort((a, b) => a - b)

  const found: KeyMoment[] = selected.map((idx) => {
    const w = validWindows[idx]
    return {
      title: cleanTitle(w.text, 10),
      timestamp: w.start,
      endTimestamp: null,
    }
  })

  const centroid = meanEmbedding(embeddings)
  const centrality = embeddings.map((e, i) => ({
    index: i,
    score: cosineSimilarity(e, centroid),
  }))
  centrality.sort((a, b) => b.score - a.score)

  let addedCentral = 0
  for (const c of centrality) {
    if (addedCentral >= 2) break
    const w = validWindows[c.index]
    const nearExisting = found.some(
      (m) => Math.abs(m.timestamp - w.start) < 15
    )
    if (!nearExisting) {
      found.push({
        title: cleanTitle(w.text, 10),
        timestamp: w.start,
        endTimestamp: null,
      })
      addedCentral++
    }
  }

  found.sort((a, b) => a.timestamp - b.timestamp)
  return found
}
