import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// Mock db module
vi.mock('@/lib/db', () => ({
  db: {
    video: {
      findUnique: vi.fn(),
    },
  },
}))

// Mock canAccessVideo
vi.mock('@/app/api/lib/can-access-video', () => ({
  canAccessVideo: vi.fn(),
}))

// Mock youtube-transcript
vi.mock('youtube-transcript', () => ({
  YoutubeTranscript: {
    fetchTranscript: vi.fn(),
  },
}))

import { db } from '@/lib/db'
import { canAccessVideo } from '@/app/api/lib/can-access-video'
import { YoutubeTranscript } from 'youtube-transcript'
import { POST } from './route'

function makeReq(headers?: Record<string, string>): NextRequest {
  return new NextRequest('http://localhost:3000/api/videos/vid123/key-moments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

const LD_JSON_HTML = `<html>
<script type="application/ld+json">
{"hasPart":[
  {"@type":"Clip","name":"Intro","startOffset":1,"endOffset":120},
  {"@type":"Clip","name":"Main","startOffset":120,"endOffset":300},
  {"@type":"Clip","name":"Wrap-up","startOffset":300,"endOffset":400}
]}
</script>
<body>page</body>
</html>`

const OEMBED_RESP = { description: '0:00 - Intro\n1:00 - Middle\n2:00 - End' }

const FAKE_TRANSCRIPT = [
  { text: 'hello ', duration: 2, offset: 0 },
  { text: 'welcome ', duration: 2, offset: 2000 },
  { text: "let's talk about ", duration: 2, offset: 4000 },
  { text: 'the main topic ', duration: 2, offset: 6000 },
  { text: 'now moving on ', duration: 2, offset: 8000 },
  { text: 'to something else ', duration: 2, offset: 10000 },
  { text: 'finally we ', duration: 2, offset: 12000 },
  { text: 'wrap things up ', duration: 2, offset: 14000 },
]

describe('POST /api/videos/[id]/key-moments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('fetch', vi.fn())
    ;(canAccessVideo as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ allowed: true, videoId: 'vid123' })
    ;(db.video.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'vid123',
      youtubeId: 'dQw4w9WgXcQ',
      title: 'Test Video',
    })
  })

  describe('authorization', () => {
    it('returns 400 when user ID is missing', async () => {
      const req = makeReq({}) // no x-user-id
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.error).toBe('User ID required')
    })

    it('returns 403 when access is denied', async () => {
      ;(canAccessVideo as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ allowed: false, videoId: 'vid123' })
      const req = makeReq({ 'x-user-id': 'user1' })
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(403)
      const body = await res.json()
      expect(body.error).toBe('Access denied')
    })

    it('returns 400 when video has no youtubeId', async () => {
      ;(db.video.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: 'vid123',
        youtubeId: '',
        title: 'No YT',
      })
      const req = makeReq({ 'x-user-id': 'user1' })
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.error).toBe('No YouTube ID')
    })
  })

  describe('extraction via YouTube chapters', () => {
    it('returns moments from LD+JSON chapters', async () => {
      ;(globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(LD_JSON_HTML),
      })

      const req = makeReq({ 'x-user-id': 'user1' })
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.moments).toHaveLength(3)
      expect(body.moments[0].title).toBe('Intro')
      expect(body.moments[1].title).toBe('Main')
      expect(body.moments[2].title).toBe('Wrap-up')
    })

    it('stops at chapters and does not fall through to oembed or transcript', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(LD_JSON_HTML),
      })
      vi.stubGlobal('fetch', fetchMock)

      const req = makeReq({ 'x-user-id': 'user1' })
      await POST(req, { params: Promise.resolve({ id: 'vid123' }) })

      // Only called for the YouTube page, not for oembed (which would be a second call)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })

  describe('fallback to description timestamps', () => {
    it('parses timestamps from oembed description when no chapters', async () => {
      let callCount = 0
      ;(globalThis.fetch as ReturnType<typeof vi.fn>).mockImplementation(() => {
        callCount++
        if (callCount === 1) {
          // YouTube page — no LD+JSON chapters
          return Promise.resolve({ ok: true, text: () => Promise.resolve('<html><body></body></html>') })
        }
        // oembed
        return Promise.resolve({ ok: true, json: () => Promise.resolve(OEMBED_RESP) })
      })

      const req = makeReq({ 'x-user-id': 'user1' })
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.moments).toHaveLength(3)
      expect(body.moments[0].title).toBe('Intro')
      expect(body.moments[1].title).toBe('Middle')
      expect(body.moments[2].title).toBe('End')
    })
  })

  describe('fallback to transcript analysis', () => {
    it('uses semantic extraction when chapters and description are empty and transcript has enough text', async () => {
      let callCount = 0
      ;(globalThis.fetch as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
        callCount++
        if (callCount === 1) {
          // YouTube page — no LD+JSON chapters
          return Promise.resolve({ ok: true, text: () => Promise.resolve('<html></html>') })
        }
        if (url.includes('huggingface.co')) {
          // Return embeddings for semantic extraction
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve([
              [1, 0, 0],
              [0, 1, 0],
              [0, 1, 0],
              [0, 0, 1],
            ]),
          })
        }
        // oembed — empty description
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ description: '' }) })
      })
      // Transcript with enough words per window for semantic extraction
      ;(YoutubeTranscript.fetchTranscript as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
        { text: 'introduction welcome to this video about topic a', duration: 2, offset: 0 },
        { text: 'topic a core concepts explained here today', duration: 2, offset: 10000 },
        { text: 'topic a continues with more details on that', duration: 2, offset: 20000 },
        { text: 'topic b completely different subject matter now', duration: 2, offset: 30000 },
        { text: 'still on topic b discussing its key aspects', duration: 2, offset: 40000 },
        { text: 'topic b more in depth analysis of this area', duration: 2, offset: 50000 },
        { text: 'topic c brand new topic to discuss now here', duration: 2, offset: 60000 },
        { text: 'topic c final section wrapping up the entire video', duration: 2, offset: 70000 },
        { text: 'topic c concluding remarks and final thoughts here', duration: 2, offset: 80000 },
        { text: 'topic c goodbye and thank you for watching this', duration: 2, offset: 90000 },
      ])

      const req = makeReq({ 'x-user-id': 'user1' })
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      // Semantic extraction should produce moments
      expect(body.moments.length).toBeGreaterThanOrEqual(1)
      // Verify the HuggingFace API was called
      const fetchCalls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls
      const hfCall = fetchCalls.find((call: unknown[]) => {
        const url = call[0] as string
        return url.includes('huggingface.co')
      })
      expect(hfCall).toBeTruthy()
    })

    it('uses keyword extraction when chapters and description are empty', async () => {
      let callCount = 0
      ;(globalThis.fetch as ReturnType<typeof vi.fn>).mockImplementation(() => {
        callCount++
        if (callCount === 1) return Promise.resolve({ ok: true, text: () => Promise.resolve('<html></html>') })
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ description: '' }) })
      })
      ;(YoutubeTranscript.fetchTranscript as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(FAKE_TRANSCRIPT)

      const req = makeReq({ 'x-user-id': 'user1' })
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      // Should find "let's talk about" and "moving on"
      expect(body.moments.length).toBeGreaterThanOrEqual(1)
      const titles = body.moments.map((m: { title: string }) => m.title.toLowerCase())
      const hasTransition = titles.some((t: string) => t.includes("let's talk") || t.includes('moving on'))
      expect(hasTransition).toBe(true)
    })
  })

  describe('YouTube fetch failure', () => {
    it('returns 502 when YouTube page fetch fails', async () => {
      ;(globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 404,
      })

      const req = makeReq({ 'x-user-id': 'user1' })
      const res = await POST(req, { params: Promise.resolve({ id: 'vid123' }) })
      expect(res.status).toBe(502)
      const body = await res.json()
      expect(body.error).toBe('Failed to fetch YouTube')
    })
  })
})
