import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyAccessToken } from '@/lib/auth'

// GET /api/sessions - List all sessions for current user
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const payload = await verifyAccessToken(token)
    if (!payload) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const perPage = parseInt(searchParams.get('perPage') || '20')
    const skip = (page - 1) * perPage

    const [sessions, total] = await Promise.all([
      db.recordingSession.findMany({
        where: { userId: payload.userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: perPage,
      }),
      db.recordingSession.count({
        where: { userId: payload.userId },
      }),
    ])

    return NextResponse.json({
      items: sessions.map(s => ({
        id: s.id,
        title: s.title,
        description: s.description,
        frameCount: s.frameCount,
        durationMs: s.durationMs,
        fps: s.fps,
        isPublic: s.isPublic,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
      total,
      page,
      perPage,
    })
  } catch (error) {
    console.error('List sessions error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/sessions - Create a new session
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const payload = await verifyAccessToken(token)
    if (!payload) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    const body = await request.json()
    const { title, description } = body

    const session = await db.recordingSession.create({
      data: {
        userId: payload.userId,
        title: title || 'Untitled Session',
        description: description || '',
      },
    })

    return NextResponse.json({
      id: session.id,
      title: session.title,
      description: session.description,
      frameCount: session.frameCount,
      durationMs: session.durationMs,
      fps: session.fps,
      isPublic: session.isPublic,
      createdAt: session.createdAt,
    }, { status: 201 })
  } catch (error) {
    console.error('Create session error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
