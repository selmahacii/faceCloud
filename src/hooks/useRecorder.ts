/**
 * Recording Hook
 * Captures landmark frames at ~30fps → batches → POSTs to backend every 5s
 * 
 * Frame capture rate: 30fps (enough for smooth replay)
 * Batch POST every 5 seconds: 150 frames per batch
 */

'use client'

import { useCallback, useRef, useState } from 'react'
import { apiRequest } from '@/stores/auth'

interface CapturedFrame {
  frameIndex: number
  timestampMs: number
  landmarks: number[]
}

export function useRecorder() {
  const [isRecording, setIsRecording] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [framesSaved, setFramesSaved] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const frameBufferRef = useRef<CapturedFrame[]>([])
  const frameIndexRef = useRef(0)
  const captureIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const flushIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startTimeRef = useRef(0)
  const getLandmarksRef = useRef<(() => number[] | null) | null>(null)

  const flushBuffer = useCallback(async () => {
    if (!sessionId || frameBufferRef.current.length === 0) return

    const batch = frameBufferRef.current.splice(0, frameBufferRef.current.length)

    try {
      const response = await apiRequest('/frames/bulk', {
        method: 'POST',
        body: JSON.stringify({
          sessionId,
          frames: batch,
        }),
      })

      if (!response.ok) {
        // Re-queue frames on failure
        frameBufferRef.current.unshift(...batch)
        throw new Error('Failed to save frames')
      }

      const data = await response.json()
      setFramesSaved((prev) => prev + data.saved)
    } catch (err) {
      console.error('Frame flush error:', err)
      setError((err as Error).message)
    }
  }, [sessionId])

  const startRecording = useCallback(
    async (title: string, getLandmarks: () => number[] | null) => {
      try {
        setError(null)
        getLandmarksRef.current = getLandmarks

        // Create session on backend
        const response = await apiRequest('/sessions', {
          method: 'POST',
          body: JSON.stringify({ title }),
        })

        if (!response.ok) {
          throw new Error('Failed to create session')
        }

        const session = await response.json()
        setSessionId(session.id)
        frameIndexRef.current = 0
        setFramesSaved(0)
        startTimeRef.current = performance.now()
        frameBufferRef.current = []
        setIsRecording(true)

        // Capture frame every ~33ms (30fps)
        captureIntervalRef.current = setInterval(() => {
          const lms = getLandmarksRef.current?.()
          if (!lms) return

          frameBufferRef.current.push({
            frameIndex: frameIndexRef.current++,
            timestampMs: Math.round(performance.now() - startTimeRef.current),
            landmarks: [...lms],
          })
        }, 33)

        // Flush buffer every 5 seconds
        flushIntervalRef.current = setInterval(flushBuffer, 5000)
      } catch (err) {
        setError((err as Error).message)
      }
    },
    [flushBuffer]
  )

  const stopRecording = useCallback(async (): Promise<string | null> => {
    if (!isRecording) return null

    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current)
      captureIntervalRef.current = null
    }

    if (flushIntervalRef.current) {
      clearInterval(flushIntervalRef.current)
      flushIntervalRef.current = null
    }

    setIsRecording(false)

    // Flush remaining frames
    await flushBuffer()

    return sessionId
  }, [isRecording, sessionId, flushBuffer])

  const cancelRecording = useCallback(() => {
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current)
      captureIntervalRef.current = null
    }

    if (flushIntervalRef.current) {
      clearInterval(flushIntervalRef.current)
      flushIntervalRef.current = null
    }

    setIsRecording(false)
    setSessionId(null)
    setFramesSaved(0)
    frameBufferRef.current = []
  }, [])

  return {
    isRecording,
    sessionId,
    framesSaved,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
  }
}
