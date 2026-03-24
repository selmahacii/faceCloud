import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyAccessToken } from '@/lib/auth'

// GET /api/export/[sessionId]/json - Export session as JSON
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

    // Get session and verify ownership
    const session = await db.recordingSession.findFirst({
      where: {
        id: sessionId,
        userId: payload.userId,
      },
      include: {
        frames: {
          orderBy: { frameIndex: 'asc' },
        },
      },
    })

    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    // Build export data
    const data = {
      session: {
        id: session.id,
        title: session.title,
        frameCount: session.frameCount,
        durationMs: session.durationMs,
        fps: session.fps,
        createdAt: session.createdAt.toISOString(),
      },
      frames: session.frames.map(f => ({
        index: f.frameIndex,
        timestampMs: f.timestampMs,
        landmarks: _reshapeLandmarks(JSON.parse(f.landmarks)),
      })),
    }

    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="facecloud_${sessionId}.json"`,
      },
    })
  } catch (error) {
    console.error('Export JSON error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Reshape flat array [x0,y0,z0, x1,y1,z1, ...] → [[x,y,z], [x,y,z], ...]
function _reshapeLandmarks(flat: number[]): number[][] {
  const result: number[][] = []
  for (let i = 0; i < flat.length; i += 3) {
    result.push([flat[i], flat[i + 1], flat[i + 2]])
  }
  return result
}
