import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'

interface YTPlaylistItem {
  snippet: {
    title: string
    thumbnails: { medium?: { url: string }; high?: { url: string }; default?: { url: string } }
    resourceId: { videoId: string }
    position: number
  }
}

interface YTPage {
  items: YTPlaylistItem[]
  nextPageToken?: string
}

/**
 * POST /api/playlists/import
 * Body: { url: string, name?: string, description?: string }
 * Imports a YouTube playlist by fetching its entries via the public oEmbed/noauth RSS
 * and creating videos + playlist + playlist items.
 */
export async function POST(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const { url, name, description } = body

  if (!url) {
    return NextResponse.json({ error: 'URL is required' }, { status: 400 })
  }

  // Extract playlist ID from various YouTube URL formats
  const playlistId = extractPlaylistId(url)
  if (!playlistId) {
    return NextResponse.json(
      { error: 'Invalid YouTube playlist URL. Use youtube.com/playlist?list=...' },
      { status: 400 }
    )
  }

  // Fetch playlist items from YouTube's public playlist RSS/feed endpoint
  // We use the public JSON endpoint (no API key needed for public playlists)
  let entries: { videoId: string; title: string; thumbnail: string; position: number }[] = []

  try {
    const result = await fetchPlaylistItems(playlistId)
    entries = result
  } catch (err) {
    console.error('Failed to fetch YouTube playlist:', err)
    return NextResponse.json(
      { error: 'Failed to fetch playlist. Make sure it is public.' },
      { status: 400 }
    )
  }

  if (entries.length === 0) {
    return NextResponse.json(
      { error: 'No videos found in this playlist. It may be empty or private.' },
      { status: 400 }
    )
  }

  // Create the playlist
  const playlistName = name?.trim() || `YouTube Playlist - ${playlistId.slice(0, 8)}`
  const playlist = await db.playlist.create({
    data: {
      name: playlistName,
      description: description?.trim() || '',
      userId,
    },
    include: { _count: { select: { items: true } } },
  })

  // Batch: find existing videos in one query
  const youtubeIds = entries.map((e) => e.videoId)
  const existingVideos = await db.video.findMany({
    where: { userId, youtubeId: { in: youtubeIds } },
    select: { id: true, youtubeId: true, title: true, thumbnailUrl: true, _count: { select: { annotations: true } } },
  })
  const existingMap = new Map(existingVideos.map((v) => [v.youtubeId, v]))

  // Batch: create missing videos
  const newEntries = entries.filter((e) => !existingMap.has(e.videoId))
  if (newEntries.length > 0) {
    await db.video.createMany({
      data: newEntries.map((e) => ({
        youtubeUrl: `https://www.youtube.com/watch?v=${e.videoId}`,
        youtubeId: e.videoId,
        title: e.title,
        thumbnailUrl: e.thumbnail,
        userId,
      })),
    })
  }

  // Refetch all videos that should now exist (existing + newly created)
  const allVideos = await db.video.findMany({
    where: { userId, youtubeId: { in: youtubeIds } },
    select: { id: true, youtubeId: true, title: true, thumbnailUrl: true, _count: { select: { annotations: true } } },
  })
  const allVideosMap = new Map(allVideos.map((v) => [v.youtubeId, v]))

  // Batch: create playlist items
  await db.playlistVideo.createMany({
    data: entries.map((e) => {
      const vid = allVideosMap.get(e.videoId)
      return { playlistId: playlist.id, videoId: vid!.id, sortOrder: e.position }
    }),
  })

  const createdVideos = allVideos

  // Return the full playlist with items
  const fullPlaylist = await db.playlist.findUnique({
    where: { id: playlist.id },
    include: {
      _count: { select: { items: true } },
      items: {
        include: {
          video: {
            select: {
              id: true,
              youtubeId: true,
              title: true,
              thumbnailUrl: true,
              youtubeUrl: true,
              _count: { select: { annotations: true } },
            },
          },
        },
        orderBy: { sortOrder: 'asc' },
      },
    },
  })

  return NextResponse.json(fullPlaylist, { status: 201 })
}

function extractPlaylistId(url: string): string | null {
  // youtube.com/playlist?list=PLxxxxx
  let match = url.match(/[?&]list=([a-zA-Z0-9_-]+)/)
  if (match) return match[1]

  // youtu.be/ or just a raw playlist ID
  if (/^[a-zA-Z0-9_-]{10,}$/.test(url.trim())) return url.trim()

  return null
}

async function fetchPlaylistItems(
  playlistId: string
): Promise<{ videoId: string; title: string; thumbnail: string; position: number }[]> {
  const entries: { videoId: string; title: string; thumbnail: string; position: number }[] = []

  // Use YouTube's public playlist feed (no API key required)
  // The embed page returns HTML we can parse, but a more reliable approach
  // is using the public oEmbed-like endpoints.
  // We'll use the YouTube Data API v3 public endpoint with built-in scraping fallback.

  let pageToken = ''

  // Try fetching via the public JSON endpoint first
  // YouTube playlist RSS feed is accessible without API keys
  try {
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`
    const res = await fetch(feedUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; OMNI/1.0)' },
      signal: AbortSignal.timeout(15000),
    })

    if (res.ok) {
      const text = await res.text()
      // Parse XML — each entry has <yt:videoId> and <title>
      // Simple regex parsing (no XML parser dependency needed)
      const videoIdRegex = /<yt:videoId>([^<]+)<\/yt:videoId>/g
      const titleRegex = /<title>([^<]+)<\/title>/g
      const thumbnailRegex = /<media:thumbnail[^>]+url="([^"]+)"/g

      const videoIds: string[] = []
      const titles: string[] = []
      const thumbnails: string[] = []

      let m: RegExpExecArray | null
      while ((m = videoIdRegex.exec(text)) !== null) videoIds.push(m[1])
      while ((m = titleRegex.exec(text)) !== null) titles.push(m[1])
      while ((m = thumbnailRegex.exec(text)) !== null) thumbnails.push(m[1])

      // First title is the feed title (playlist name), skip it
      for (let i = 0; i < videoIds.length; i++) {
        entries.push({
          videoId: videoIds[i],
          title: titles[i + 1] || `Video ${i + 1}`,
          thumbnail: thumbnails[i] || `https://img.youtube.com/vi/${videoIds[i]}/mqdefault.jpg`,
          position: i,
        })
      }

      return entries
    }
  } catch {
    // RSS feed failed, try alternative
  }

  // Fallback: scrape the playlist page for video IDs
  // This works for public playlists
  try {
    const pageUrl = `https://www.youtube.com/playlist?list=${playlistId}`
    const res = await fetch(pageUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; OMNI/1.0)' },
      signal: AbortSignal.timeout(15000),
    })

    if (res.ok) {
      const html = await res.text()
      // Extract video IDs from ytInitialData JSON
      const dataMatch = html.match(/var ytInitialData\s*=\s*({.+?});\s*<\/script>/s)
      if (dataMatch) {
        const data = JSON.parse(dataMatch[1])
        const tabs = data?.contents?.twoColumnBrowseResultsRenderer?.tabs
        if (tabs) {
          const contentTab = tabs.find(
            (t: Record<string, unknown>) => (t as Record<string, any>)?.tabRenderer?.selected
          )
          const items =
            contentTab?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]
              ?.itemSectionRenderer?.contents?.[0]?.playlistVideoListRenderer
              ?.contents || []

          for (let i = 0; i < items.length; i++) {
            const renderer = items[i]?.playlistVideoRenderer
            if (renderer?.videoId) {
              entries.push({
                videoId: renderer.videoId,
                title: renderer.title?.runs?.[0]?.text || `Video ${i + 1}`,
                thumbnail:
                  renderer.thumbnail?.thumbnails?.[0]?.url ||
                  `https://img.youtube.com/vi/${renderer.videoId}/mqdefault.jpg`,
                position: i,
              })
            }
          }
        }
      }

      // Secondary: regex fallback for video IDs
      if (entries.length === 0) {
        const idMatches = html.matchAll(/\/watch\?v=([a-zA-Z0-9_-]{11})/g)
        const seen = new Set<string>()
        for (const m of idMatches) {
          if (!seen.has(m[1])) {
            seen.add(m[1])
            entries.push({
              videoId: m[1],
              title: `Video ${entries.length + 1}`,
              thumbnail: `https://img.youtube.com/vi/${m[1]}/mqdefault.jpg`,
              position: entries.length,
            })
          }
        }
      }
    }
  } catch {
    // Both methods failed
  }

  return entries
}