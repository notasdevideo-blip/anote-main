import { db } from '@/lib/db'
import { NextRequest, NextResponse } from 'next/server'
import { writeFile } from 'fs/promises'
import path from 'path'
import crypto from 'crypto'

export async function POST(req: NextRequest) {
  const userId = req.headers.get('x-user-id')
  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 })
  }

  try {
    const formData = await req.formData()
    const file = formData.get('video') as File | null
    const title = (formData.get('title') as string)?.trim()

    if (!file) {
      return NextResponse.json({ error: 'No video file provided' }, { status: 400 })
    }

    // Validate file type
    const allowedTypes = [
      'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
      'video/x-msvideo', 'video/x-matroska',
    ]
    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(mp4|webm|ogg|mov|avi|mkv)$/i)) {
      return NextResponse.json({ error: 'Unsupported video format. Use MP4, WebM, OGG, MOV, AVI, or MKV.' }, { status: 400 })
    }

    // Limit file size (500 MB)
    const MAX_SIZE = 500 * 1024 * 1024
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File too large. Maximum size is 500 MB.' }, { status: 400 })
    }

    // Generate unique filename
    const ext = path.extname(file.name) || '.mp4'
    const uniqueName = `${crypto.randomUUID()}${ext}`
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'videos')
    const filePath = path.join(uploadDir, uniqueName)

    // Write file
    const bytes = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(bytes))

    const videoTitle = title || file.name.replace(/\.[^/.]+$/, '') || 'Uploaded Video'

    // Create database record
    const video = await db.video.create({
      data: {
        title: videoTitle,
        thumbnailUrl: '',
        filePath: `/uploads/videos/${uniqueName}`,
        fileSize: file.size,
        userId,
      },
      include: { _count: { select: { annotations: true } } },
    })

    return NextResponse.json(video, { status: 201 })
  } catch (err) {
    console.error('Video upload error:', err)
    return NextResponse.json({ error: 'Failed to upload video' }, { status: 500 })
  }
}