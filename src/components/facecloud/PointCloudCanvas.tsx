'use client'

import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react'
import { usePointCloud } from '@/hooks/usePointCloud'
import type { CloudMode } from '@/types'

export interface PointCloudCanvasHandle {
  setLandmarks: (landmarks: number[] | null) => void
  setMode: (mode: CloudMode) => void
}

interface PointCloudCanvasProps {
  className?: string
  mode?: CloudMode
  onFpsChange?: (fps: number) => void
  onPointCountChange?: (count: number) => void
}

export const PointCloudCanvas = forwardRef<PointCloudCanvasHandle, PointCloudCanvasProps>(
  function PointCloudCanvas({ className = '', mode, onFpsChange, onPointCountChange }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const { fps, pointCount, setLandmarks, setMode } = usePointCloud(canvasRef)

    useEffect(() => {
      if (mode) setMode(mode)
    }, [mode, setMode])

    useEffect(() => {
      onFpsChange?.(fps)
    }, [fps, onFpsChange])

    useEffect(() => {
      onPointCountChange?.(pointCount)
    }, [pointCount, onPointCountChange])

    useImperativeHandle(ref, () => ({
      setLandmarks,
      setMode,
    }), [setLandmarks, setMode])

    return (
      <canvas
        ref={canvasRef}
        className={`w-full h-full ${className}`}
        style={{ display: 'block' }}
      />
    )
  }
)
