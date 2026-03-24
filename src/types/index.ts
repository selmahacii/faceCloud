// FaceCloud Types

export interface User {
  id: string
  email: string
  username: string
  createdAt: string
  lastLoginAt?: string
}

export interface RecordingSession {
  id: string
  title: string
  description: string
  frameCount: number
  durationMs: number
  fps: number
  isPublic: boolean
  createdAt: string
  updatedAt: string
}

export interface FrameData {
  id: string
  frameIndex: number
  timestampMs: number
  landmarks: number[]
}

export interface RoomMember {
  userId: string
  username: string
}

export type CloudMode = 'scatter' | 'wire' | 'depth'

export interface AuthState {
  user: User | null
  token: string | null
  isLoggedIn: boolean
}

export interface SessionState {
  sessions: RecordingSession[]
  currentSession: RecordingSession | null
  isLoading: boolean
}

export interface RoomState {
  roomId: string | null
  members: RoomMember[]
  isConnected: boolean
}
