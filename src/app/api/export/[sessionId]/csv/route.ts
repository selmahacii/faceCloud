import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyAccessToken } from '@/lib/auth'

// GET /api/export/[sessionId]/csv - Export session as CSV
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

    // Build CSV
    const lines: string[] = []

    // Header: frame_index, timestamp_ms, lm0_x, lm0_y, lm0_z, lm1_x, ...
    const header = ['frame_index', 'timestamp_ms']
    for (let i = 0; i < 468; i++) {
      header.push(`lm${i}_x`, `lm${i}_y`, `lm${i}_z`)
    }
    lines.push(header.join(','))

    // Data rows
    for (const frame of session.frames) {
      const landmarks = JSON.parse(frame.landmarks) as number[]
      const row = [frame.frameIndex.toString(), frame.timestampMs.toString()]
      row.push(...landmarks.map(v => v.toString()))
      lines.push(row.join(','))
    }

    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="facecloud_${sessionId}.csv"`,
      },
    })
  } catch (error) {
    console.error('Export CSV error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
