import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyAccessToken } from '@/lib/auth'

// GET /api/export/[sessionId]/ply - Export last frame as PLY 3D point cloud
// PLY format opens in: Blender, MeshLab, CloudCompare, ParaView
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
          orderBy: { frameIndex: 'desc' },
          take: 1,
        },
      },
    })

    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    if (session.frames.length === 0) {
      return NextResponse.json({ error: 'No frames in session' }, { status: 404 })
    }

    const lastFrame = session.frames[0]
    const landmarks = JSON.parse(lastFrame.landmarks) as number[]
    const n = 468 // Number of face landmarks

    // PLY header
    const lines: string[] = [
      'ply',
      'format ascii 1.0',
      `comment FaceCloud export - session ${sessionId}`,
      `comment Created: ${session.createdAt.toISOString()}`,
      `element vertex ${n}`,
      'property float x',
      'property float y',
      'property float z',
      'property uchar red',
      'property uchar green',
      'property uchar blue',
      'end_header',
    ]

    // Vertex data with yellow-green color (R=170, G=255, B=68)
    for (let i = 0; i < n; i++) {
      const x = landmarks[i * 3]
      const y = landmarks[i * 3 + 1]
      const z = landmarks[i * 3 + 2]
      lines.push(`${x.toFixed(6)} ${y.toFixed(6)} ${z.toFixed(6)} 170 255 68`)
    }

    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="facecloud_${sessionId}.ply"`,
      },
    })
  } catch (error) {
    console.error('Export PLY error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
