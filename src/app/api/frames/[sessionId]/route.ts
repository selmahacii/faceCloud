import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyAccessToken } from '@/lib/auth'

// GET /api/frames/[sessionId] - Get all frames for a session
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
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

    const { sessionId } = await params
    const { searchParams } = new URL(request.url)
    const skip = parseInt(searchParams.get('skip') || '0')
    const limit = parseInt(searchParams.get('limit') || '1800')

    // Verify ownership
    const session = await db.recordingSession.findFirst({
      where: {
        id: sessionId,
        userId: payload.userId,
      },
    })

    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    // Get frames
    const frames = await db.frameData.findMany({
      where: { sessionId },
      orderBy: { frameIndex: 'asc' },
      skip,
      take: Math.min(limit, 3600), // Max 2 minutes at 30fps
    })

    return NextResponse.json(
      frames.map(f => ({
        id: f.id,
        frameIndex: f.frameIndex,
        timestampMs: f.timestampMs,
        landmarks: JSON.parse(f.landmarks),
      }))
    )
  } catch (error) {
    console.error('Get frames error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
