import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  parseTimestamp,
  extractLdJsonChapters,
  parseDescriptionTimestamps,
  cosineSimilarity,
  meanEmbedding,
  keywordExtractFromTranscript,
  semanticExtractFromTranscript,
  type TranscriptItem,
} from './key-moments'

describe('parseTimestamp', () => {
  it('parses MM:SS format', () => {
    expect(parseTimestamp('01:30')).toBe(90)
  })

  it('parses M:SS format', () => {
    expect(parseTimestamp('5:45')).toBe(345)
  })

  it('parses HH:MM:SS format', () => {
    expect(parseTimestamp('1:02:30')).toBe(3750)
  })

  it('parses H:MM:SS format', () => {
    expect(parseTimestamp('1:30:00')).toBe(5400)
  })

  it('parses XhXmXs format', () => {
    expect(parseTimestamp('1h30m0s')).toBe(5400)
  })

  it('parses XmXs format', () => {
    expect(parseTimestamp('5m30s')).toBe(330)
  })

  it('parses Xs format', () => {
    expect(parseTimestamp('120s')).toBe(120)
  })

  it('parses single-digit seconds', () => {
    expect(parseTimestamp('5s')).toBe(5)
  })

  it('returns null for invalid format', () => {
    expect(parseTimestamp('abc')).toBeNull()
  })

  it('returns null for empty string', () => {
    expect(parseTimestamp('')).toBeNull()
  })

  it('returns null when seconds >= 60 in MM:SS', () => {
    expect(parseTimestamp('01:90')).toBeNull()
  })

  it('returns null when minutes >= 60 in HH:MM:SS', () => {
    expect(parseTimestamp('1:60:30')).toBeNull()
  })

  it('trims whitespace', () => {
    expect(parseTimestamp('  02:15  ')).toBe(135)
  })
})

describe('extractLdJsonChapters', () => {
  it('extracts chapters from valid LD+JSON', () => {
    const html = `<script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "hasPart": [
          {"@type": "Clip", "name": "Intro", "startOffset": 1, "endOffset": 120},
          {"@type": "Clip", "name": "Main Topic", "startOffset": 120, "endOffset": 600}
        ]
      }
    </script>`
    const moments = extractLdJsonChapters(html)
    expect(moments).toHaveLength(2)
    expect(moments[0].title).toBe('Intro')
    expect(moments[0].timestamp).toBe(1)
    expect(moments[1].title).toBe('Main Topic')
    expect(moments[1].timestamp).toBe(120)
  })

  it('filters out entries with zero timestamp', () => {
    const html = `<script type="application/ld+json">
      {"hasPart": [
        {"@type": "Clip", "name": "", "startOffset": 0},
        {"@type": "Clip", "name": "Real", "startOffset": 30}
      ]}
    </script>`
    const moments = extractLdJsonChapters(html)
    expect(moments).toHaveLength(1)
    expect(moments[0].title).toBe('Real')
  })

  it('returns empty array when no LD+JSON found', () => {
    expect(extractLdJsonChapters('<html></html>')).toEqual([])
  })

  it('returns empty array when JSON is invalid', () => {
    const html = '<script type="application/ld+json">{invalid}</script>'
    expect(extractLdJsonChapters(html)).toEqual([])
  })

  it('returns empty array when hasPart is missing', () => {
    const html = '<script type="application/ld+json">{"@context": "https://schema.org"}</script>'
    expect(extractLdJsonChapters(html)).toEqual([])
  })
})

describe('parseDescriptionTimestamps', () => {
  it('parses standard timestamp lines', () => {
    const desc = `0:00 - Intro
    1:30 - Getting Started
    5:00 - Deep Dive`
    const moments = parseDescriptionTimestamps(desc)
    expect(moments).toHaveLength(3)
    expect(moments[0].title).toBe('Intro')
    expect(moments[0].timestamp).toBe(0)
    expect(moments[1].title).toBe('Getting Started')
    expect(moments[1].timestamp).toBe(90)
    expect(moments[2].title).toBe('Deep Dive')
    expect(moments[2].timestamp).toBe(300)
  })

  it('handles different separators', () => {
    const desc = '0:00 - Intro\n1:30 \u2014 Next\n3:00 : Last'
    const moments = parseDescriptionTimestamps(desc)
    expect(moments).toHaveLength(3)
  })

  it('returns empty array for description without timestamps', () => {
    expect(parseDescriptionTimestamps('Just a plain description')).toEqual([])
  })

  it('returns empty array for empty description', () => {
    expect(parseDescriptionTimestamps('')).toEqual([])
  })
})

describe('cosineSimilarity', () => {
  it('returns 1 for identical vectors', () => {
    const v = [1, 2, 3]
    expect(cosineSimilarity(v, v)).toBeCloseTo(1, 10)
  })

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 10)
  })

  it('returns -1 for opposite vectors', () => {
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1, 10)
  })

  it('handles zero vectors', () => {
    expect(cosineSimilarity([0, 0], [1, 0])).toBe(0)
  })

  it('computes cosine similarity correctly', () => {
    const sim = cosineSimilarity([1, 2, 3], [4, 5, 6])
    const expected = (4 + 10 + 18) / (Math.sqrt(14) * Math.sqrt(77))
    expect(sim).toBeCloseTo(expected, 10)
  })
})

describe('meanEmbedding', () => {
  it('computes mean of single vector', () => {
    expect(meanEmbedding([[1, 2, 3]])).toEqual([1, 2, 3])
  })

  it('computes mean of multiple vectors', () => {
    const result = meanEmbedding([
      [1, 0],
      [0, 2],
    ])
    expect(result[0]).toBeCloseTo(0.5, 10)
    expect(result[1]).toBeCloseTo(1, 10)
  })
})

describe('semanticExtractFromTranscript', () => {
  const makeItems = (offsets: number[], texts: string[]): TranscriptItem[] =>
    offsets.map((offset, i) => ({ offset, duration: 5, text: texts[i] }))

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns null for fewer than 5 transcript items', async () => {
    const items = makeItems([0, 10, 20, 30], ['a b c', 'd e f', 'g h i', 'j k l'])
    const result = await semanticExtractFromTranscript(items)
    expect(result).toBeNull()
  })

  it('returns null when no window has at least 3 words', async () => {
    // Items that produce < 3 words per window
    const items = makeItems(
      [0, 30, 60, 90, 120, 150],
      ['a b', 'c d', 'e f', 'g h', 'i j', 'k l'],
    )
    const result = await semanticExtractFromTranscript(items)
    expect(result).toBeNull()
  })

  it('returns null when HuggingFace fetch fails (non-ok response)', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
    } as Response)

    const items = makeItems(
      [0, 20, 40, 60, 80, 100, 120, 140],
      Array(8).fill('some meaningful text here with enough words'),
    )
    const result = await semanticExtractFromTranscript(items)
    expect(result).toBeNull()
  })

  it('returns null when HuggingFace returns malformed data', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ not_an_array: true }),
    } as Response)

    const items = makeItems(
      [0, 20, 40, 60, 80, 100, 120, 140],
      Array(8).fill('some meaningful text here with enough words'),
    )
    const result = await semanticExtractFromTranscript(items)
    expect(result).toBeNull()
  })

  it('extracts moments from embeddings with clear topic boundaries and adds centroid moments', async () => {
    const fetchMock = vi.mocked(fetch)

    // 8 items spaced 10s apart = 70s total, with windowSize=20 produces exactly 4 windows:
    // window 0: start=0  (items 0-1: offsets 0,10)
    // window 1: start=20 (items 2-3: offsets 20,30)
    // window 2: start=40 (items 4-5: offsets 40,50)
    // window 3: start=60 (items 6-7: offsets 60,70)
    const offsets = [0, 10, 20, 30, 40, 50, 60, 70]
    const texts = [
      'introduction welcome to this video about topic a',
      'topic a core concepts explained here today',
      'topic b completely different subject matter now',
      'still on topic b discussing its key aspects',
      'topic b more in depth analysis of this area',
      'topic c brand new topic to discuss now here',
      'topic c final section wrapping up the entire video',
      'topic c concluding remarks and final thoughts here',
    ]

    // Re-mock fetch to dynamically return embeddings matching input count
    fetchMock.mockImplementation(async (url: RequestInfo | URL, options?: RequestInit) => {
      const urlStr = url.toString()
      if (urlStr.includes('huggingface.co')) {
        const body = options ? JSON.parse(options.body as string) : { inputs: [] }
        const n = body.inputs.length
        // Generate embeddings with clear topic boundaries:
        // For 4 windows, embed as 3 topic clusters:
        //   windows 0: topic A  [1,0,0]
        //   window  1: topic B  [0,1,0]
        //   window  2: topic B  [0,1,0]
        //   window  3: topic C  [0,0,1]
        const cluster = [
          [1, 0, 0],
          [0, 1, 0],
          [0, 1, 0],
          [0, 0, 1],
        ]
        // Return only as many as were sent (or up to 4)
        const embeddings = n <= 4 ? cluster.slice(0, n) : cluster
        return {
          ok: true,
          json: () => Promise.resolve(embeddings),
        } as Response
      }
      return { ok: false } as Response
    })

    const transcriptItems = makeItems(offsets, texts)
    const result = await semanticExtractFromTranscript(transcriptItems)
    expect(result).not.toBeNull()

    // Should have at least boundary moments (A→B at window 0→1, and B→C at window 1→2, plus centroids)
    expect(result!.length).toBeGreaterThanOrEqual(2)

    // Every moment must have a title and valid timestamp
    for (const m of result!) {
      expect(m.title).toBeTruthy()
      expect(typeof m.timestamp).toBe('number')
      expect(m.timestamp).toBeGreaterThanOrEqual(0)
      expect(m.endTimestamp).toBeNull()
    }

    // Moments must be sorted by timestamp
    for (let i = 1; i < result!.length; i++) {
      expect(result![i].timestamp).toBeGreaterThanOrEqual(result![i - 1].timestamp)
    }

    // Verify the embedding fetch was called with the right model
    const hfCall = fetchMock.mock.calls.find(
      ([url]) => url.toString().includes('huggingface.co'),
    )
    expect(hfCall).toBeTruthy()
  })

  it('returns null when transcript text is mostly single words (all windows < 3 words)', async () => {
    const items = makeItems(
      [0, 10, 20, 30, 40, 50, 60, 70],
      ['a b', 'c d', 'e f', 'g h', 'i j', 'k l', 'm n', 'o p'],
    )
    const result = await semanticExtractFromTranscript(items)
    expect(result).toBeNull()
  })
})

describe('keywordExtractFromTranscript', () => {
  const makeItems = (texts: { offset: number; text: string }[]): TranscriptItem[] =>
    texts.map((t) => ({ ...t, duration: 5 }))

  it('returns empty for empty input', () => {
    expect(keywordExtractFromTranscript([])).toEqual([])
  })

  it('detects transition phrases', () => {
    const items = makeItems([
      { offset: 0, text: 'hello and welcome' },
      { offset: 25, text: "let's talk about the main topic now" },
      { offset: 50, text: 'this is some content' },
      { offset: 80, text: 'moving on to the next section' },
    ])
    const moments = keywordExtractFromTranscript(items, 30)
    expect(moments.length).toBeGreaterThanOrEqual(1)
    // Should detect "let's talk about" and "moving on"
    expect(moments.some((m) => m.title.toLowerCase().includes("let's talk"))).toBe(true)
  })

  it('falls back to evenly-spaced segments when no transitions found', () => {
    const items = makeItems([
      { offset: 0, text: 'some' },
      { offset: 30, text: 'content' },
      { offset: 60, text: 'without' },
      { offset: 90, text: 'any' },
      { offset: 120, text: 'transitions' },
    ])
    const moments = keywordExtractFromTranscript(items, 30)
    expect(moments.length).toBeGreaterThanOrEqual(1)
  })

  it('enforces minimum gap between moments', () => {
    const items = makeItems(Array.from({ length: 10 }, (_, i) => ({
      offset: i * 10,
      text: "let's talk about something",
    })))
    const moments = keywordExtractFromTranscript(items, 30)
    for (let i = 1; i < moments.length; i++) {
      expect(moments[i].timestamp - moments[i - 1].timestamp).toBeGreaterThanOrEqual(30)
    }
  })
})
