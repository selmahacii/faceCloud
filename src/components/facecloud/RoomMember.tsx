'use client'

import { useRef, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { usePointCloud } from '@/hooks/usePointCloud'

interface RoomMemberProps {
  userId: string
  username: string
  landmarks: number[] | null
}

export function RoomMember({ userId, username, landmarks }: RoomMemberProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { setLandmarks } = usePointCloud(canvasRef)

  useEffect(() => {
    setLandmarks(landmarks)
  }, [landmarks, setLandmarks])

  return (
    <Card className="bg-black/50 border-border/50 overflow-hidden">
      <div className="aspect-square relative">
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          style={{ display: 'block' }}
        />
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
          <span className="text-xs font-medium text-white truncate block">
            {username}
          </span>
        </div>
      </div>
    </Card>
  )
}
