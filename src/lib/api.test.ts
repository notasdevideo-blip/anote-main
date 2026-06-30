import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { formatTimestamp, isDirectVideoUrl, extractYouTubeId, timeAgo } from './api'

describe('formatTimestamp', () => {
  it('formats zero seconds', () => {
    expect(formatTimestamp(0)).toBe('00:00')
  })

  it('formats seconds only', () => {
    expect(formatTimestamp(45)).toBe('00:45')
  })

  it('formats minutes and seconds', () => {
    expect(formatTimestamp(125)).toBe('02:05')
  })

  it('formats hours as minutes', () => {
    expect(formatTimestamp(3661)).toBe('61:01')
  })

  it('pads single-digit minutes and seconds', () => {
    expect(formatTimestamp(63)).toBe('01:03')
  })

  it('handles large values', () => {
    expect(formatTimestamp(9999)).toBe('166:39')
  })

  it('handles floats by flooring', () => {
    expect(formatTimestamp(90.7)).toBe('01:30')
  })
})

describe('isDirectVideoUrl', () => {
  it('accepts http URLs', () => {
    expect(isDirectVideoUrl('http://example.com/video.mp4')).toBe(true)
  })

  it('accepts https URLs', () => {
    expect(isDirectVideoUrl('https://example.com/video.mp4')).toBe(true)
  })

  it('rejects empty string', () => {
    expect(isDirectVideoUrl('')).toBe(false)
  })

  it('rejects relative URLs', () => {
    expect(isDirectVideoUrl('/path/to/video.mp4')).toBe(false)
  })

  it('rejects random text', () => {
    expect(isDirectVideoUrl('not a url')).toBe(false)
  })

  it('rejects javascript protocol', () => {
    expect(isDirectVideoUrl('javascript:alert(1)')).toBe(false)
  })
})

describe('extractYouTubeId', () => {
  it('extracts from standard watch URL', () => {
    expect(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('extracts from youtu.be short URL', () => {
    expect(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('extracts from embed URL', () => {
    expect(extractYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('extracts from /v/ URL', () => {
    expect(extractYouTubeId('https://www.youtube.com/v/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('extracts plain ID', () => {
    expect(extractYouTubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('handles URLs with extra params', () => {
    expect(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=120')).toBe('dQw4w9WgXcQ')
  })

  it('returns null for invalid input', () => {
    expect(extractYouTubeId('')).toBeNull()
  })

  it('returns null for non-YouTube URLs', () => {
    expect(extractYouTubeId('https://vimeo.com/12345')).toBeNull()
  })

  it('handles IDs with hyphens and underscores', () => {
    expect(extractYouTubeId('a-b_c1D2e3F')).toBe('a-b_c1D2e3F')
  })
})

describe('timeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-30T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns "just now" for less than 60 seconds', () => {
    expect(timeAgo(new Date('2026-06-30T11:59:30Z').toISOString())).toBe('just now')
  })

  it('returns minutes ago', () => {
    expect(timeAgo(new Date('2026-06-30T11:55:00Z').toISOString())).toBe('5m ago')
  })

  it('returns hours ago', () => {
    expect(timeAgo(new Date('2026-06-30T09:00:00Z').toISOString())).toBe('3h ago')
  })

  it('returns days ago', () => {
    const threeDaysAgo = new Date('2026-06-27T12:00:00Z').toISOString()
    expect(timeAgo(threeDaysAgo)).toBe('3d ago')
  })

  it('returns formatted date for older than 30 days', () => {
    const oldDate = new Date('2026-05-01T12:00:00Z').toISOString()
    const result = timeAgo(oldDate)
    expect(result).toBeTypeOf('string')
    expect(result).not.toMatch(/^(just now|\d+[mhd] ago)$/)
  })
})
