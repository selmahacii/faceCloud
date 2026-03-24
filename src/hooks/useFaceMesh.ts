/**
 * MediaPipe FaceMesh Hook
 * Encapsulates all MediaPipe logic for face tracking
 * 
 * Returns:
 * - landmarks: flat array of 1404 floats (468 landmarks × xyz)
 * - faceDetected: boolean
 * - isRunning: boolean
 * - startCamera(): starts face tracking
 * - stopCamera(): stops face tracking
 */

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    FaceMesh: any
    Camera: any
  }
}

const SCRIPTS = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js',
  'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js',
]

export function useFaceMesh(videoId: string = 'mediapipe-video') {
  const [landmarks, setLandmarks] = useState<number[] | null>(null)
  const [faceDetected, setFaceDetected] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const faceMeshRef = useRef<any>(null)
  const cameraRef = useRef<any>(null)

  const loadScript = useCallback((src: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve()
        return
      }
      const script = document.createElement('script')
      script.src = src
      script.crossOrigin = 'anonymous'
      script.onload = () => resolve()
      script.onerror = () => reject(new Error(`Failed to load script: ${src}`))
      document.head.appendChild(script)
    })
  }, [])

  const startCamera = useCallback(async () => {
    if (isRunning) return

    try {
      setError(null)

      // Load MediaPipe scripts
      for (const src of SCRIPTS) {
        await loadScript(src)
      }

      const videoEl = document.getElementById(videoId) as HTMLVideoElement
      if (!videoEl) {
        throw new Error('Video element not found')
      }

      const { FaceMesh, Camera } = window

      // Initialize FaceMesh
      faceMeshRef.current = new FaceMesh({
        locateFile: (file: string) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      })

      faceMeshRef.current.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.55,
        minTrackingConfidence: 0.5,
      })

      faceMeshRef.current.onResults((results: any) => {
        if (results.multiFaceLandmarks?.length > 0) {
          const lms = results.multiFaceLandmarks[0]
          // Flatten to [x0, y0, z0, x1, y1, z1, ...]
          const flat = new Array(lms.length * 3)
          for (let i = 0; i < lms.length; i++) {
            flat[i * 3] = lms[i].x
            flat[i * 3 + 1] = lms[i].y
            flat[i * 3 + 2] = lms[i].z
          }
          setLandmarks(flat)
          setFaceDetected(true)
        } else {
          setLandmarks(null)
          setFaceDetected(false)
        }
      })

      // Initialize Camera
      cameraRef.current = new Camera(videoEl, {
        onFrame: async () => {
          if (faceMeshRef.current) {
            await faceMeshRef.current.send({ image: videoEl })
          }
        },
        width: 640,
        height: 480,
      })

      await cameraRef.current.start()
      setIsRunning(true)
    } catch (err) {
      setError((err as Error).message)
    }
  }, [isRunning, videoId, loadScript])

  const stopCamera = useCallback(() => {
    if (cameraRef.current) {
      cameraRef.current.stop()
    }
    if (faceMeshRef.current) {
      faceMeshRef.current.close()
    }
    setIsRunning(false)
    setLandmarks(null)
    setFaceDetected(false)
  }, [])

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  return {
    landmarks,
    faceDetected,
    isRunning,
    error,
    startCamera,
    stopCamera,
  }
}
