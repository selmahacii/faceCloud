import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyAccessToken } from '@/lib/auth'

interface FrameInput {
  frameIndex: number
  timestampMs: number
  landmarks: number[]
}

// POST /api/frames/bulk - Save a batch of frames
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
    const { sessionId, frames }: { sessionId: string; frames: FrameInput[] } = body

    if (!sessionId || !frames || !Array.isArray(frames)) {
      return NextResponse.json(
        { error: 'sessionId and frames array are required' },
        { status: 400 }
      )
    }

    // Verify session belongs to user
    const session = await db.recordingSession.findFirst({
      where: {
        id: sessionId,
        userId: payload.userId,
      },
    })

    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    // Bulk insert frames
    const frameObjects = frames.map(f => ({
      sessionId,
      frameIndex: f.frameIndex,
      timestampMs: f.timestampMs,
      landmarks: JSON.stringify(f.landmarks),
    }))

    await db.frameData.createMany({
      data: frameObjects,
    })

    // Update session stats
    if (frames.length > 0) {
      const lastTs = Math.max(...frames.map(f => f.timestampMs))
      await db.recordingSession.update({
        where: { id: sessionId },
        data: {
          frameCount: { increment: frames.length },
          durationMs: lastTs,
        },
      })
    }

    return NextResponse.json({ saved: frames.length })
  } catch (error) {
    console.error('Bulk frames error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
