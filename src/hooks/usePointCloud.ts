/**
 * Three.js Point Cloud Hook with Custom GLSL Shaders
 * Takes a canvas ref + landmark array → renders glowing 3D face cloud
 * 
 * Key features:
 * - Custom ShaderMaterial with AdditiveBlending for glow effect
 * - EMA smoothing on landmark positions (ALPHA=0.25)
 * - Per-frame BufferAttribute updates
 * - Orbital rotation animation when face is tracked
 * - Three modes: scatter (default), wire, depth
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { CloudMode } from '@/types'

const N = 468 // Number of face landmarks
const ALPHA = 0.25 // EMA smoothing factor

// Face mesh connections for wire mode
const FACE_CONNECTIONS = [
  [10, 338], [338, 297], [297, 332], [332, 284], [284, 251], [251, 389],
  [389, 356], [356, 454], [454, 323], [323, 361], [361, 288], [288, 397],
  [397, 365], [365, 379], [379, 378], [378, 400], [400, 377], [377, 152],
  [152, 148], [148, 176], [176, 149], [149, 150], [150, 136], [136, 172],
  [172, 58], [58, 132], [132, 93], [93, 234], [234, 127], [127, 162],
  [162, 21], [21, 54], [54, 103], [103, 67], [67, 109], [109, 10],
  [33, 160], [160, 158], [158, 133], [133, 153], [153, 144], [144, 33],
  [362, 385], [385, 387], [387, 263], [263, 373], [373, 380], [380, 362],
  [61, 185], [185, 40], [40, 39], [39, 37], [37, 0], [0, 267],
  [267, 269], [269, 270], [270, 291], [291, 61],
  [78, 95], [95, 88], [88, 178], [178, 87], [87, 14],
  [14, 317], [317, 402], [402, 318], [318, 324], [324, 308], [308, 78],
]

const KEY_POINTS = new Set([1, 4, 6, 33, 61, 133, 152, 263, 291, 362, 10, 199])
const KEY_LARGE = new Set([1, 4, 33, 133, 263, 362, 61, 291, 10, 152])

const VERTEX_SHADER = `
  attribute float size;
  attribute vec3 color;
  varying vec3 vColor;
  varying float vSize;
  uniform float time;
  
  void main() {
    vColor = color;
    vSize = size;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float breath = 1.0 + sin(time * 1.5 + position.y * 3.0) * 0.012;
    gl_PointSize = size * breath * (300.0 / -mvPos.z);
    gl_Position = projectionMatrix * mvPos;
  }
`

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vSize;
  uniform float time;
  
  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = length(uv);
    if (d > 1.0) discard;
    
    float core  = 1.0 - smoothstep(0.0, 0.4, d);
    float glow  = 1.0 - smoothstep(0.3, 1.0, d);
    float alpha = core * 0.9 + glow * 0.4;
    float flicker = 0.88 + sin(time * 8.0 + vSize * 100.0) * 0.12;
    alpha *= flicker;
    
    gl_FragColor = vec4(vColor * (core * 1.6 + 0.4), alpha);
  }
`

export function usePointCloud(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const [mode, setMode] = useState<CloudMode>('scatter')
  const [fps, setFps] = useState(0)
  const [pointCount, setPointCount] = useState(0)

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const pointCloudRef = useRef<THREE.Points | null>(null)
  const wireLinesRef = useRef<THREE.LineSegments | null>(null)
  const cloudMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const wireMatRef = useRef<THREE.LineBasicMaterial | null>(null)
  const clockRef = useRef<THREE.Clock | null>(null)
  const animFrameRef = useRef<number>(0)
  const initializedRef = useRef(false)

  // EMA smoothed positions
  const smoothPosRef = useRef(
    Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0 }))
  )

  // Current landmarks to render
  const currentLandmarksRef = useRef<number[] | null>(null)
  const frameCountRef = useRef(0)
  const lastFpsTimeRef = useRef(0)
  const modeRef = useRef<CloudMode>('scatter')

  // Keep modeRef in sync
  useEffect(() => {
    modeRef.current = mode
    if (wireMatRef.current) {
      wireMatRef.current.opacity = mode === 'wire' ? 0.5 : 0
    }
  }, [mode])

  useEffect(() => {
    if (!canvasRef.current || initializedRef.current) return
    initializedRef.current = true

    const canvas = canvasRef.current

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    })
    renderer.setClearColor(0x000000, 1)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    rendererRef.current = renderer

    // Scene
    const scene = new THREE.Scene()
    sceneRef.current = scene

    // Clock
    const clock = new THREE.Clock()
    clockRef.current = clock

    // Camera
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const camera = new THREE.PerspectiveCamera(60, w / h, 0.01, 100)
    camera.position.set(0, 0, 3)
    cameraRef.current = camera
    renderer.setSize(w, h, false)

    // Background stars
    const starGeo = new THREE.BufferGeometry()
    const starPositions = new Float32Array(800 * 3)
    for (let i = 0; i < 800; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 20
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 20
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 20 - 5
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          color: 0x334422,
          size: 0.015,
          transparent: true,
          opacity: 0.4,
        })
      )
    )

    // Point cloud geometry
    const positions = new Float32Array(N * 3)
    const colors = new Float32Array(N * 3)
    const sizes = new Float32Array(N)
    for (let i = 0; i < N; i++) sizes[i] = 3.5

    const cloudGeo = new THREE.BufferGeometry()
    cloudGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    cloudGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    cloudGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1))

    // Custom GLSL shader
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

    // Wire mesh
    const wirePositions = new Float32Array(FACE_CONNECTIONS.length * 2 * 3)
    const wireGeo = new THREE.BufferGeometry()
    wireGeo.setAttribute('position', new THREE.BufferAttribute(wirePositions, 3))
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x44ff88,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    })
    wireMatRef.current = wireMat
    const wireLines = new THREE.LineSegments(wireGeo, wireMat)
    wireLinesRef.current = wireLines
    scene.add(wireLines)

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      if (!renderer || !canvas) return
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    })
    resizeObserver.observe(canvas)

    // Animation loop
    function animate() {
      animFrameRef.current = requestAnimationFrame(animate)

      if (!clockRef.current || !rendererRef.current || !sceneRef.current || !cameraRef.current) return

      const t = clockRef.current.getElapsedTime()

      if (cloudMatRef.current) {
        cloudMatRef.current.uniforms.time.value = t
      }

      // Update cloud
      const pc = pointCloudRef.current
      const wl = wireLinesRef.current
      if (pc && wl) {
        const posAttr = pc.geometry.attributes.position as THREE.BufferAttribute
        const colAttr = pc.geometry.attributes.color as THREE.BufferAttribute
        const sizAttr = pc.geometry.attributes.size as THREE.BufferAttribute

        const smoothPos = smoothPosRef.current
        const currentLms = currentLandmarksRef.current
        const currentMode = modeRef.current

        if (currentLms) {
          const lms = currentLms
          const count = Math.min(N, lms.length / 3)
          setPointCount(count)

          for (let i = 0; i < count; i++) {
            const lx = lms[i * 3]
            const ly = lms[i * 3 + 1]
            const lz = lms[i * 3 + 2]

            const tx = -(lx - 0.5) * 3.5
            const ty = -(ly - 0.5) * 3.5
            const tz = lz * 5.0

            smoothPos[i].x += ALPHA * (tx - smoothPos[i].x)
            smoothPos[i].y += ALPHA * (ty - smoothPos[i].y)
            smoothPos[i].z += ALPHA * (tz - smoothPos[i].z)

            posAttr.setXYZ(i, smoothPos[i].x, smoothPos[i].y, smoothPos[i].z)

            if (currentMode === 'depth') {
              const d = Math.max(0, Math.min(1, (lz + 0.15) / 0.3))
              colAttr.setXYZ(i, Math.max(0, 1 - d), d * 0.85, d * 0.25)
            } else {
              const bright = KEY_POINTS.has(i) ? 1.0 : 0.55 + Math.random() * 0.25
              colAttr.setXYZ(i, bright * 0.67, bright, bright * 0.27)
            }

            const depthScale = 1.0 + lz * 2.0
            sizAttr.setX(i, (KEY_LARGE.has(i) ? 5.5 : 3.5) * Math.max(0.5, depthScale))
          }

          pc.rotation.y = Math.sin(t * 0.25) * 0.4
          pc.rotation.x = Math.cos(t * 0.18) * 0.15
          wl.rotation.copy(pc.rotation)

          if (currentMode === 'wire' && wireMatRef.current) {
            const wp = wl.geometry.attributes.position as THREE.BufferAttribute
            FACE_CONNECTIONS.forEach(([a, b], idx) => {
              const pa = smoothPos[a]
              const pb = smoothPos[b]
              wp.setXYZ(idx * 2, pa.x, pa.y, pa.z)
              wp.setXYZ(idx * 2 + 1, pb.x, pb.y, pb.z)
            })
            ;(wl.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
          }
        } else {
          setPointCount(0)
          for (let i = 0; i < N; i++) {
            const angle = (i / N) * Math.PI * 2 + t * 0.1
            const r = 0.5 + Math.sin(i * 0.7 + t * 0.3) * 0.3
            const tx = Math.cos(angle) * r * 0.8
            const ty = Math.sin(angle * 2) * r * 0.3

            smoothPos[i].x += 0.02 * (tx - smoothPos[i].x)
            smoothPos[i].y += 0.02 * (ty - smoothPos[i].y)
            smoothPos[i].z += 0.02 * (0 - smoothPos[i].z)

            posAttr.setXYZ(i, smoothPos[i].x, smoothPos[i].y, smoothPos[i].z)
            colAttr.setXYZ(i, 0.08, 0.2 + Math.random() * 0.1, 0.04)
            sizAttr.setX(i, 1.5)
          }

          pc.rotation.y += 0.004
        }

        posAttr.needsUpdate = true
        colAttr.needsUpdate = true
        sizAttr.needsUpdate = true
      }

      // Subtle camera drift
      cameraRef.current.position.x = Math.sin(t * 0.12) * 0.08
      cameraRef.current.position.y = Math.cos(t * 0.09) * 0.05

      rendererRef.current.render(sceneRef.current, cameraRef.current)

      // FPS counter
      frameCountRef.current++
      if (t - lastFpsTimeRef.current >= 1) {
        setFps(frameCountRef.current)
        frameCountRef.current = 0
        lastFpsTimeRef.current = t
      }
    }

    // Start animation
    animate()

    // Cleanup
    return () => {
      cancelAnimationFrame(animFrameRef.current)
      resizeObserver.disconnect()
      renderer.dispose()
      rendererRef.current = null
      initializedRef.current = false
    }
  }, [canvasRef])

  const setLandmarks = (lms: number[] | null) => {
    currentLandmarksRef.current = lms
  }

  return {
    mode,
    fps,
    pointCount,
    setLandmarks,
    setMode,
  }
}
