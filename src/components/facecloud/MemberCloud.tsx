'use client'

import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react'
import * as THREE from 'three'
import type { CloudMode } from '@/types'

const N = 468
const ALPHA = 0.25

const KEY_POINTS = new Set([1, 4, 6, 33, 61, 133, 152, 263, 291, 362, 10, 199])
const KEY_LARGE = new Set([1, 4, 33, 133, 263, 362, 61, 291, 10, 152])

const VERTEX_SHADER = `
  attribute float size;
  attribute vec3 color;
  varying vec3 vColor;
  uniform float time;
  
  void main() {
    vColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float breath = 1.0 + sin(time * 1.5 + position.y * 3.0) * 0.012;
    gl_PointSize = size * breath * (200.0 / -mvPos.z);
    gl_Position = projectionMatrix * mvPos;
  }
`

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  uniform float time;
  
  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = length(uv);
    if (d > 1.0) discard;
    
    float core  = 1.0 - smoothstep(0.0, 0.4, d);
    float glow  = 1.0 - smoothstep(0.3, 1.0, d);
    float alpha = core * 0.9 + glow * 0.4;
    
    gl_FragColor = vec4(vColor * (core * 1.6 + 0.4), alpha);
  }
`

export interface MemberCloudHandle {
  setLandmarks: (landmarks: number[] | null) => void
}

interface MemberCloudProps {
  className?: string
  color?: string
}

export const MemberCloud = forwardRef<MemberCloudHandle, MemberCloudProps>(
  function MemberCloud({ className = '', color = '#44ff88' }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
    const sceneRef = useRef<THREE.Scene | null>(null)
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
    const pointCloudRef = useRef<THREE.Points | null>(null)
    const cloudMatRef = useRef<THREE.ShaderMaterial | null>(null)
    const clockRef = useRef<THREE.Clock | null>(null)
    const animFrameRef = useRef<number>(0)
    const initializedRef = useRef(false)

    const smoothPosRef = useRef(
      Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0 }))
    )
    const currentLandmarksRef = useRef<number[] | null>(null)

    useEffect(() => {
      if (!canvasRef.current || initializedRef.current) return
      initializedRef.current = true

      const canvas = canvasRef.current

      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
      })
      renderer.setClearColor(0x000000, 0)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      rendererRef.current = renderer

      const scene = new THREE.Scene()
      sceneRef.current = scene

      const clock = new THREE.Clock()
      clockRef.current = clock

      const w = canvas.clientWidth || 200
      const h = canvas.clientHeight || 150
      const camera = new THREE.PerspectiveCamera(60, w / h, 0.01, 100)
      camera.position.set(0, 0, 2.5)
      cameraRef.current = camera
      renderer.setSize(w, h, false)

      const positions = new Float32Array(N * 3)
      const colors = new Float32Array(N * 3)
      const sizes = new Float32Array(N)
      for (let i = 0; i < N; i++) sizes[i] = 2.5

      const cloudGeo = new THREE.BufferGeometry()
      cloudGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      cloudGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      cloudGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1))

      const cloudMat = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
      })
      cloudMatRef.current = cloudMat

      const pointCloud = new THREE.Points(cloudGeo, cloudMat)
      pointCloudRef.current = pointCloud
      scene.add(pointCloud)

      function animate() {
        animFrameRef.current = requestAnimationFrame(animate)

        if (!clockRef.current || !rendererRef.current || !sceneRef.current || !cameraRef.current) return

        const t = clockRef.current.getElapsedTime()

        if (cloudMatRef.current) {
          cloudMatRef.current.uniforms.time.value = t
        }

        const pc = pointCloudRef.current
        if (pc) {
          const posAttr = pc.geometry.attributes.position as THREE.BufferAttribute
          const colAttr = pc.geometry.attributes.color as THREE.BufferAttribute
          const sizAttr = pc.geometry.attributes.size as THREE.BufferAttribute

          const smoothPos = smoothPosRef.current
          const currentLms = currentLandmarksRef.current

          if (currentLms) {
            const lms = currentLms
            const count = Math.min(N, lms.length / 3)

            for (let i = 0; i < count; i++) {
              const lx = lms[i * 3]
              const ly = lms[i * 3 + 1]
              const lz = lms[i * 3 + 2]

              const tx = -(lx - 0.5) * 3.0
              const ty = -(ly - 0.5) * 3.0
              const tz = lz * 4.0

              smoothPos[i].x += ALPHA * (tx - smoothPos[i].x)
              smoothPos[i].y += ALPHA * (ty - smoothPos[i].y)
              smoothPos[i].z += ALPHA * (tz - smoothPos[i].z)

              posAttr.setXYZ(i, smoothPos[i].x, smoothPos[i].y, smoothPos[i].z)

              const bright = KEY_POINTS.has(i) ? 1.0 : 0.55 + Math.random() * 0.2
              colAttr.setXYZ(i, bright * 0.4, bright * 0.9, bright * 0.6)

              const depthScale = 1.0 + lz * 1.5
              sizAttr.setX(i, (KEY_LARGE.has(i) ? 4.0 : 2.5) * Math.max(0.5, depthScale))
            }

            pc.rotation.y = Math.sin(t * 0.25) * 0.3
            pc.rotation.x = Math.cos(t * 0.18) * 0.1
          } else {
            for (let i = 0; i < N; i++) {
              const angle = (i / N) * Math.PI * 2 + t * 0.1
              const r = 0.3 + Math.sin(i * 0.7 + t * 0.3) * 0.2
              const tx = Math.cos(angle) * r * 0.6
              const ty = Math.sin(angle * 2) * r * 0.2

              smoothPos[i].x += 0.02 * (tx - smoothPos[i].x)
              smoothPos[i].y += 0.02 * (ty - smoothPos[i].y)
              smoothPos[i].z += 0.02 * (0 - smoothPos[i].z)

              posAttr.setXYZ(i, smoothPos[i].x, smoothPos[i].y, smoothPos[i].z)
              colAttr.setXYZ(i, 0.05, 0.15 + Math.random() * 0.05, 0.03)
              sizAttr.setX(i, 1.0)
            }

            pc.rotation.y += 0.003
          }

          posAttr.needsUpdate = true
          colAttr.needsUpdate = true
          sizAttr.needsUpdate = true
        }

        rendererRef.current.render(sceneRef.current, cameraRef.current)
      }

      animate()

      return () => {
        cancelAnimationFrame(animFrameRef.current)
        renderer.dispose()
        rendererRef.current = null
        initializedRef.current = false
      }
    }, [])

    const setLandmarks = (lms: number[] | null) => {
      currentLandmarksRef.current = lms
    }

    useImperativeHandle(ref, () => ({
      setLandmarks,
    }), [])

    return (
      <canvas
        ref={canvasRef}
        className={`w-full h-full ${className}`}
        style={{ display: 'block' }}
      />
    )
  }
)
