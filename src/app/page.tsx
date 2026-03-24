'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuthStore, apiRequest } from '@/stores/auth'
import { useFaceMesh } from '@/hooks/useFaceMesh'
import { usePointCloud } from '@/hooks/usePointCloud'
import { useRecorder } from '@/hooks/useRecorder'
import { useWebSocket } from '@/hooks/useWebSocket'
import { ModeSelector } from '@/components/facecloud/ModeSelector'
import { RecordingControls } from '@/components/facecloud/RecordingControls'
import type { User, RecordingSession, FrameData, CloudMode, RoomMember } from '@/types'
import {
  Video,
  VideoOff,
  LogOut,
  User as UserIcon,
  Sparkles,
  History,
  Users,
  Play,
  Download,
  Trash2,
  Clock,
  Frame,
  ChevronRight,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  XCircle,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { MemberCloud, type MemberCloudHandle } from '@/components/facecloud/MemberCloud'

type View = 'login' | 'studio' | 'dashboard' | 'room' | 'replay'

export default function FaceCloudApp() {
  const { user, token, isLoggedIn, login, logout } = useAuthStore()
  const [view, setView] = useState<View>('login')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auth form state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [isRegister, setIsRegister] = useState(false)

  // Sessions state
  const [sessions, setSessions] = useState<RecordingSession[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)

  // Room state
  const [roomId, setRoomId] = useState('')
  const [roomMembers, setRoomMembers] = useState<RoomMember[]>([])
  const [isConnecting, setIsConnecting] = useState(false)
  const [copied, setCopied] = useState(false)

  // Replay state
  const [replaySession, setReplaySession] = useState<RecordingSession | null>(null)
  const [replayFrames, setReplayFrames] = useState<FrameData[]>([])
  const [replayIndex, setReplayIndex] = useState(0)
  const [isReplaying, setIsReplaying] = useState(false)

  // Check auth on mount
  useEffect(() => {
    if (isLoggedIn && user) {
      // Use setTimeout to avoid cascading renders
      const timer = setTimeout(() => setView('studio'), 0)
      return () => clearTimeout(timer)
    }
  }, [isLoggedIn, user])

  // Auth handlers
  const handleAuth = async () => {
    setError(null)
    setIsLoading(true)

    try {
      if (isRegister) {
        if (!username.trim()) {
          setError('Username is required')
          setIsLoading(false)
          return
        }
        const res = await apiRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, username, password }),
        })
        if (!res.ok) {
          const data = await res.json()
          setError(data.error || 'Registration failed')
          setIsLoading(false)
          return
        }
        // Auto-login after registration
        const loginRes = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        if (loginRes.ok) {
          const data = await loginRes.json()
          login(data.user, data.accessToken)
          setView('studio')
        }
      } else {
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        if (!res.ok) {
          const data = await res.json()
          setError(data.error || 'Login failed')
          setIsLoading(false)
          return
        }
        const data = await res.json()
        login(data.user, data.accessToken)
        setView('studio')
      }
    } catch (err) {
      setError('Network error')
    }
    setIsLoading(false)
  }

  const handleLogout = () => {
    logout()
    setView('login')
    setEmail('')
    setPassword('')
    setUsername('')
  }

  // Load sessions
  const loadSessions = async () => {
    setSessionsLoading(true)
    try {
      const res = await apiRequest('/sessions')
      if (res.ok) {
        const data = await res.json()
        setSessions(data.items || [])
      }
    } catch (err) {
      console.error('Failed to load sessions:', err)
    }
    setSessionsLoading(false)
  }

  // Delete session
  const deleteSession = async (id: string) => {
    try {
      await apiRequest(`/sessions/${id}`, { method: 'DELETE' })
      setSessions(sessions.filter(s => s.id !== id))
    } catch (err) {
      console.error('Failed to delete session:', err)
    }
  }

  // Navigate to dashboard
  const goToDashboard = async () => {
    setView('dashboard')
    await loadSessions()
  }

  // Generate room ID
  const generateRoomId = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase()
  }

  // Copy room ID to clipboard
  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Render login view
  if (view === 'login') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-black via-gray-950 to-black flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-white">FaceCloud</h1>
            </div>
            <p className="text-gray-400">Real-time 3D face point cloud platform</p>
          </div>

          {/* Auth Card */}
          <Card className="bg-gray-900/50 border-gray-800 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-white">
                {isRegister ? 'Create Account' : 'Welcome Back'}
              </CardTitle>
              <CardDescription>
                {isRegister
                  ? 'Sign up to start capturing your face in 3D'
                  : 'Sign in to access your face recordings'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isRegister && (
                <div className="space-y-2">
                  <label className="text-sm text-gray-400">Username</label>
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="your_username"
                    className="bg-gray-950 border-gray-800 focus:border-green-500"
                  />
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm text-gray-400">Email</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-gray-950 border-gray-800 focus:border-green-500"
                  onKeyDown={(e) => e.key === 'Enter' && handleAuth()}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-gray-400">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="bg-gray-950 border-gray-800 focus:border-green-500"
                  onKeyDown={(e) => e.key === 'Enter' && handleAuth()}
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </div>
              )}

              <Button
                onClick={handleAuth}
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {isRegister ? 'Create Account' : 'Sign In'}
              </Button>

              <div className="text-center text-sm text-gray-400">
                {isRegister ? (
                  <>
                    Already have an account?{' '}
                    <button
                      onClick={() => { setIsRegister(false); setError(null) }}
                      className="text-green-400 hover:underline"
                    >
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    Don't have an account?{' '}
                    <button
                      onClick={() => { setIsRegister(true); setError(null) }}
                      className="text-green-400 hover:underline"
                    >
                      Sign up
                    </button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Features */}
          <div className="mt-8 grid grid-cols-3 gap-4 text-center">
            <div className="p-3">
              <div className="w-10 h-10 mx-auto rounded-lg bg-green-950 flex items-center justify-center mb-2">
                <Video className="w-5 h-5 text-green-400" />
              </div>
              <p className="text-xs text-gray-400">Real-time Capture</p>
            </div>
            <div className="p-3">
              <div className="w-10 h-10 mx-auto rounded-lg bg-green-950 flex items-center justify-center mb-2">
                <Sparkles className="w-5 h-5 text-green-400" />
              </div>
              <p className="text-xs text-gray-400">3D Point Cloud</p>
            </div>
            <div className="p-3">
              <div className="w-10 h-10 mx-auto rounded-lg bg-green-950 flex items-center justify-center mb-2">
                <Users className="w-5 h-5 text-green-400" />
              </div>
              <p className="text-xs text-gray-400">Live Rooms</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Render main app views
  return (
    <div className="min-h-screen bg-black flex flex-col">
      {/* Navigation */}
      <nav className="bg-gray-950/80 backdrop-blur-sm border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-white">FaceCloud</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={view === 'studio' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setView('studio')}
              className={view === 'studio' ? 'bg-green-600 hover:bg-green-700' : 'text-gray-400'}
            >
              <Video className="w-4 h-4 mr-2" />
              Studio
            </Button>
            <Button
              variant={view === 'dashboard' ? 'default' : 'ghost'}
              size="sm"
              onClick={goToDashboard}
              className={view === 'dashboard' ? 'bg-green-600 hover:bg-green-700' : 'text-gray-400'}
            >
              <History className="w-4 h-4 mr-2" />
              Sessions
            </Button>
            <Button
              variant={view === 'room' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => {
                setRoomId(generateRoomId())
                setView('room')
              }}
              className={view === 'room' ? 'bg-green-600 hover:bg-green-700' : 'text-gray-400'}
            >
              <Users className="w-4 h-4 mr-2" />
              Rooms
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <UserIcon className="w-4 h-4" />
              {user?.username}
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-gray-400">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'studio' && <StudioView setView={setView} />}
        {view === 'dashboard' && (
          <DashboardView
            sessions={sessions}
            isLoading={sessionsLoading}
            onDelete={deleteSession}
            onReplay={(session) => {
              setReplaySession(session)
              setView('replay')
            }}
          />
        )}
        {view === 'room' && (
          <RoomView
            roomId={roomId}
            copied={copied}
            onCopy={copyRoomId}
            onLeave={() => setView('studio')}
          />
        )}
        {view === 'replay' && replaySession && (
          <ReplayView
            session={replaySession}
            onBack={() => setView('dashboard')}
          />
        )}
      </main>
    </div>
  )
}

// Studio View Component
function StudioView({ setView }: { setView: (v: View) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const { landmarks, faceDetected, isRunning, error, startCamera, stopCamera } = useFaceMesh('mediapipe-video')
  const { mode, fps, pointCount, setLandmarks, setMode } = usePointCloud(canvasRef)
  const { isRecording, framesSaved, startRecording, stopRecording } = useRecorder()
  const [showSuccess, setShowSuccess] = useState(false)

  // Update point cloud when landmarks change
  useEffect(() => {
    setLandmarks(landmarks)
  }, [landmarks, setLandmarks])

  // Auto-start camera
  useEffect(() => {
    startCamera()
    return () => stopCamera()
  }, [])

  const handleStartRecording = async () => {
    const title = `Session ${new Date().toLocaleString()}`
    await startRecording(title, () => landmarks)
  }

  const handleStopRecording = async () => {
    const sessionId = await stopRecording()
    if (sessionId) {
      setShowSuccess(true)
      setTimeout(() => setShowSuccess(false), 3000)
    }
  }

  return (
    <div className="relative w-full h-[calc(100vh-60px)] bg-black overflow-hidden">
      {/* Hidden video element for MediaPipe */}
      <video
        id="mediapipe-video"
        ref={videoRef}
        playsInline
        muted
        className="hidden"
      />

      {/* Three.js canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
      />

      {/* Scanlines overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.1) 2px, rgba(0,0,0,0.1) 4px)',
        }}
      />

      {/* Corner brackets */}
      <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-green-500/50" />
      <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-green-500/50" />
      <div className="absolute bottom-20 left-4 w-8 h-8 border-b-2 border-l-2 border-green-500/50" />
      <div className="absolute bottom-20 right-4 w-8 h-8 border-b-2 border-r-2 border-green-500/50" />

      {/* HUD Top */}
      <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/80 to-transparent p-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm font-mono text-green-400">
              <span>{pointCount} pts</span>
              <span className="text-gray-600">•</span>
              <span>{fps} fps</span>
            </div>
            <div className={cn(
              "w-3 h-3 rounded-full transition-all",
              faceDetected ? "bg-green-400 shadow-lg shadow-green-400/50" : "bg-red-400"
            )} />
            <span className="text-xs text-gray-500">
              {faceDetected ? 'Face detected' : 'No face'}
            </span>
          </div>

          <ModeSelector current={mode} onChange={setMode} />
        </div>
      </div>

      {/* HUD Bottom */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-6">
        <div className="flex items-center justify-center gap-6">
          <Button
            variant="outline"
            size="lg"
            onClick={isRunning ? stopCamera : startCamera}
            className={cn(
              "gap-2 bg-gray-950/50",
              isRunning ? "border-red-500/50 hover:bg-red-950/50" : "border-green-500/50 hover:bg-green-950/50"
            )}
          >
            {isRunning ? (
              <>
                <VideoOff className="w-5 h-5" />
                Stop Camera
              </>
            ) : (
              <>
                <Video className="w-5 h-5" />
                Start Camera
              </>
            )}
          </Button>

          <RecordingControls
            isRecording={isRecording}
            framesSaved={framesSaved}
            onStart={handleStartRecording}
            onStop={handleStopRecording}
          />
        </div>

        {error && (
          <div className="mt-4 text-center text-red-400 text-sm flex items-center justify-center gap-2">
            <XCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        {showSuccess && (
          <div className="mt-4 text-center text-green-400 text-sm flex items-center justify-center gap-2">
            <Check className="w-4 h-4" />
            Recording saved successfully!
          </div>
        )}
      </div>
    </div>
  )
}

// Dashboard View Component
function DashboardView({
  sessions,
  isLoading,
  onDelete,
  onReplay,
}: {
  sessions: RecordingSession[]
  isLoading: boolean
  onDelete: (id: string) => void
  onReplay: (session: RecordingSession) => void
}) {
  const [exportingId, setExportingId] = useState<string | null>(null)

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const handleExport = async (sessionId: string, format: 'json' | 'csv' | 'ply') => {
    setExportingId(sessionId)
    try {
      const response = await apiRequest(`/export/${sessionId}/${format}`)
      if (!response.ok) {
        throw new Error('Export failed')
      }
      
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `facecloud_${sessionId}.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Export error:', err)
    }
    setExportingId(null)
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Recording Sessions</h1>
          <p className="text-gray-400 mt-1">Your saved face point cloud recordings</p>
        </div>
        <Badge variant="outline" className="bg-green-950/50 border-green-500/50 text-green-400">
          {sessions.length} sessions
        </Badge>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-green-400" />
        </div>
      ) : sessions.length === 0 ? (
        <Card className="bg-gray-900/50 border-gray-800">
          <CardContent className="py-20 text-center">
            <Video className="w-12 h-12 mx-auto text-gray-600 mb-4" />
            <h3 className="text-lg font-medium text-gray-400">No recordings yet</h3>
            <p className="text-gray-500 mt-2">Start recording in the Studio to capture your face</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sessions.map((session) => (
            <Card
              key={session.id}
              className="bg-gray-900/50 border-gray-800 hover:border-green-500/50 transition-colors"
            >
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-base flex items-center justify-between">
                  <span className="truncate">{session.title}</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-gray-400">
                        <Download className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem 
                        onClick={() => handleExport(session.id, 'json')}
                        disabled={exportingId === session.id}
                      >
                        {exportingId === session.id ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : null}
                        Export as JSON
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleExport(session.id, 'csv')}
                        disabled={exportingId === session.id}
                      >
                        Export as CSV
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleExport(session.id, 'ply')}
                        disabled={exportingId === session.id}
                      >
                        Export as PLY (3D)
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardTitle>
                <CardDescription className="flex items-center gap-2 text-xs">
                  <Clock className="w-3 h-3" />
                  {formatDate(session.createdAt)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-sm text-gray-400 mb-4">
                  <div className="flex items-center gap-1">
                    <Frame className="w-4 h-4 text-green-400" />
                    {session.frameCount.toLocaleString()} frames
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4 text-green-400" />
                    {formatDuration(session.durationMs)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onReplay(session)}
                    className="flex-1 bg-green-950/50 border-green-500/50 hover:bg-green-900/50"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Replay
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onDelete(session.id)}
                    className="bg-red-950/50 border-red-500/50 hover:bg-red-900/50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// Room View Component
function RoomView({
  roomId,
  copied,
  onCopy,
  onLeave,
}: {
  roomId: string
  copied: boolean
  onCopy: () => void
  onLeave: () => void
}) {
  const { user } = useAuthStore()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { landmarks, faceDetected, isRunning, startCamera, stopCamera } = useFaceMesh('room-video')
  const { setLandmarks } = usePointCloud(canvasRef)
  const [members, setMembers] = useState<RoomMember[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [memberLandmarks, setMemberLandmarks] = useState<Map<string, number[]>>(new Map())
  const memberCloudRefs = useRef<Map<string, MemberCloudHandle>>(new Map())

  const {
    connect,
    disconnect,
    joinRoom,
    leaveRoom,
    sendFrame,
    isConnected: wsConnected,
  } = useWebSocket({
    onRoomState: (state) => {
      setMembers(state.members)
    },
    onUserJoined: (member) => {
      setMembers((prev) => [...prev, member])
    },
    onUserLeft: (member) => {
      setMembers((prev) => prev.filter((m) => m.userId !== member.userId))
      setMemberLandmarks((prev) => {
        const next = new Map(prev)
        next.delete(member.userId)
        return next
      })
    },
    onFrame: (frame) => {
      setMemberLandmarks((prev) => {
        const next = new Map(prev)
        next.set(frame.userId, frame.landmarks)
        return next
      })
    },
    onError: (message) => {
      console.error('WebSocket error:', message)
    },
  })

  // Connect and join room
  useEffect(() => {
    if (!user) return

    startCamera()
    connect()

    // Wait for connection then join
    const joinTimer = setTimeout(() => {
      joinRoom(roomId, user.id, user.username)
    }, 500)

    // Send frames at 20fps
    const frameInterval = setInterval(() => {
      if (landmarks && wsConnected) {
        sendFrame(landmarks, performance.now())
      }
    }, 50)

    return () => {
      clearTimeout(joinTimer)
      clearInterval(frameInterval)
      leaveRoom()
      disconnect()
      stopCamera()
    }
  }, [user, roomId])

  // Update point cloud
  useEffect(() => {
    setLandmarks(landmarks)
  }, [landmarks, setLandmarks])

  // Update member clouds
  useEffect(() => {
    memberLandmarks.forEach((lms, userId) => {
      const cloud = memberCloudRefs.current.get(userId)
      if (cloud) {
        cloud.setLandmarks(lms)
      }
    })
  }, [memberLandmarks])

  return (
    <div className="min-h-[calc(100vh-60px)] bg-black p-4">
      {/* Hidden video */}
      <video id="room-video" playsInline muted className="hidden" />

      <div className="max-w-6xl mx-auto">
        {/* Room Header */}
        <Card className="bg-gray-900/50 border-gray-800 mb-6">
          <CardContent className="py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-gray-400">Room:</span>
                <code className="bg-gray-800 px-3 py-1 rounded text-green-400 font-mono text-lg">
                  {roomId}
                </code>
                <Button variant="ghost" size="sm" onClick={onCopy} className="h-8 w-8 p-0">
                  {copied ? (
                    <Check className="w-4 h-4 text-green-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-gray-400" />
                  )}
                </Button>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "gap-1",
                  wsConnected
                    ? "bg-green-950/50 border-green-500/50 text-green-400"
                    : "bg-yellow-950/50 border-yellow-500/50 text-yellow-400"
                )}
              >
                {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {wsConnected ? 'Connected' : 'Connecting...'}
              </Badge>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="bg-gray-800 border-gray-700">
                {members.length + 1} online
              </Badge>
              <Button variant="destructive" size="sm" onClick={onLeave}>
                Leave Room
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Main Grid */}
        <div className="grid gap-4 lg:grid-cols-3">
          {/* My Cloud */}
          <div className="lg:col-span-2">
            <Card className="bg-gray-900/50 border-gray-800 overflow-hidden">
              <div className="p-3 bg-gray-900 border-b border-gray-800 flex items-center justify-between">
                <span className="text-sm text-gray-400">
                  {user?.username} (you)
                </span>
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  faceDetected ? "bg-green-400" : "bg-red-400"
                )} />
              </div>
              <div className="relative aspect-video bg-black">
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full"
                />
              </div>
            </Card>
          </div>

          {/* Members List */}
          <div>
            <Card className="bg-gray-900/50 border-gray-800">
              <CardHeader className="py-3">
                <CardTitle className="text-sm text-gray-400">Room Members</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-3 p-2 bg-green-950/30 rounded-lg border border-green-500/30">
                  <div className="w-8 h-8 rounded-full bg-green-600 flex items-center justify-center text-white text-sm">
                    {user?.username?.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-white text-sm">{user?.username}</span>
                  <Badge variant="outline" className="ml-auto text-xs bg-green-900/50 border-green-500/50 text-green-400">
                    You
                  </Badge>
                </div>

                {members.map((member) => (
                  <div
                    key={member.userId}
                    className="bg-gray-800/50 rounded-lg overflow-hidden"
                  >
                    <div className="relative aspect-video bg-black">
                      <MemberCloud
                        ref={(el) => {
                          if (el) {
                            memberCloudRefs.current.set(member.userId, el)
                          } else {
                            memberCloudRefs.current.delete(member.userId)
                          }
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 p-2 border-t border-gray-700">
                      <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center text-white text-xs">
                        {member.username.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-gray-300 text-sm flex-1 truncate">{member.username}</span>
                      {memberLandmarks.has(member.userId) && (
                        <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                      )}
                    </div>
                  </div>
                ))}

                {members.length === 0 && (
                  <p className="text-gray-500 text-sm text-center py-4">
                    Share the room ID to invite others
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

// Replay View Component
function ReplayView({
  session,
  onBack,
}: {
  session: RecordingSession
  onBack: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { setLandmarks, setMode, mode } = usePointCloud(canvasRef)
  const [frames, setFrames] = useState<FrameData[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isExporting, setIsExporting] = useState(false)
  const playIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Load frames
  useEffect(() => {
    const loadFrames = async () => {
      try {
        const res = await apiRequest(`/frames/${session.id}`)
        if (res.ok) {
          const data = await res.json()
          setFrames(data)
        }
      } catch (err) {
        console.error('Failed to load frames:', err)
      }
      setIsLoading(false)
    }
    loadFrames()
  }, [session.id])

  // Play animation
  useEffect(() => {
    if (isPlaying && frames.length > 0) {
      playIntervalRef.current = setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev >= frames.length - 1) {
            setIsPlaying(false)
            return prev
          }
          return prev + 1
        })
      }, 33) // ~30fps
    }

    return () => {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current)
      }
    }
  }, [isPlaying, frames.length])

  // Update point cloud
  useEffect(() => {
    if (frames[currentIndex]) {
      setLandmarks(frames[currentIndex].landmarks)
    }
  }, [frames, currentIndex, setLandmarks])

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const handleExport = async (format: 'json' | 'csv' | 'ply') => {
    setIsExporting(true)
    try {
      const response = await apiRequest(`/export/${session.id}/${format}`)
      if (!response.ok) {
        throw new Error('Export failed')
      }
      
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `facecloud_${session.id}.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Export error:', err)
    }
    setIsExporting(false)
  }

  return (
    <div className="min-h-[calc(100vh-60px)] bg-black">
      {/* Header */}
      <div className="bg-gray-950/80 border-b border-gray-800 p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={onBack} className="text-gray-400">
              <ChevronRight className="w-4 h-4 rotate-180 mr-1" />
              Back
            </Button>
            <div>
              <h2 className="text-white font-medium">{session.title}</h2>
              <p className="text-gray-400 text-sm">
                {session.frameCount.toLocaleString()} frames • {formatDuration(session.durationMs)}
              </p>
            </div>
          </div>
          <ModeSelector current={mode} onChange={setMode} />
        </div>
      </div>

      {/* Canvas */}
      <div className="relative aspect-video max-h-[calc(100vh-200px)] bg-black">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full"
        />

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Loader2 className="w-8 h-8 animate-spin text-green-400" />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-gray-950/80 border-t border-gray-800 p-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-4 mb-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setIsPlaying(!isPlaying)}
              disabled={isLoading || frames.length === 0}
              className="bg-green-950/50 border-green-500/50 hover:bg-green-900/50"
            >
              {isPlaying ? (
                <>
                  <VideoOff className="w-5 h-5 mr-2" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 mr-2" />
                  Play
                </>
              )}
            </Button>

            <span className="text-gray-400 text-sm font-mono">
              {currentIndex + 1} / {frames.length}
            </span>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="ml-auto" disabled={isExporting}>
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4 mr-2" />
                  )}
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => handleExport('json')} disabled={isExporting}>
                  Export as JSON
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('csv')} disabled={isExporting}>
                  Export as CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('ply')} disabled={isExporting}>
                  Export as PLY (3D)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <Progress
            value={(currentIndex / (frames.length - 1)) * 100}
            className="h-1 bg-gray-800"
          />
        </div>
      </div>
    </div>
  )
}
