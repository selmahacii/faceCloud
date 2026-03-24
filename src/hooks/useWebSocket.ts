/**
 * WebSocket Hook for Real-time Room Communication
 * Handles connection, reconnection, and message handling
 */

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import type { RoomMember } from '@/types'

interface RoomState {
  members: RoomMember[]
}

interface FrameMessage {
  userId: string
  username: string
  landmarks: number[]
  timestamp: number
}

interface UseWebSocketOptions {
  onRoomState?: (state: RoomState) => void
  onUserJoined?: (member: RoomMember) => void
  onUserLeft?: (member: RoomMember) => void
  onFrame?: (frame: FrameMessage) => void
  onError?: (message: string) => void
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const [isConnected, setIsConnected] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)

  const socketRef = useRef<Socket | null>(null)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reconnectAttemptsRef = useRef(0)
  const optionsRef = useRef(options)
  const maxReconnectAttempts = 5

  // Keep options ref updated
  useEffect(() => {
    optionsRef.current = options
  }, [options])

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
    }
    socketRef.current?.disconnect()
    socketRef.current = null
    setIsConnected(false)
    setIsConnecting(false)
  }, [])

  const connect = useCallback(() => {
    if (socketRef.current?.connected || isConnecting) return

    setIsConnecting(true)

    // Connect to room service (port 3003) via gateway
    // Use XTransformPort query parameter for gateway routing
    const socket = io('/', {
      path: '/',
      transports: ['websocket'],
      reconnection: false, // Handle reconnection manually
      query: {
        XTransformPort: '3003',
      },
    })
    socketRef.current = socket

    socket.on('connect', () => {
      setIsConnected(true)
      setIsConnecting(false)
      reconnectAttemptsRef.current = 0
    })

    socket.on('disconnect', () => {
      setIsConnected(false)
      // Attempt reconnection
      if (reconnectAttemptsRef.current < maxReconnectAttempts) {
        reconnectTimeoutRef.current = setTimeout(() => {
          reconnectAttemptsRef.current++
          // Reconnect using socketRef to avoid closure issues
          if (socketRef.current && !socketRef.current.connected) {
            socketRef.current.connect()
          }
        }, 2000 * reconnectAttemptsRef.current)
      }
    })

    socket.on('room-state', (data: RoomState) => {
      optionsRef.current.onRoomState?.(data)
    })

    socket.on('user-joined', (data: RoomMember) => {
      optionsRef.current.onUserJoined?.(data)
    })

    socket.on('user-left', (data: RoomMember) => {
      optionsRef.current.onUserLeft?.(data)
    })

    socket.on('frame', (data: FrameMessage) => {
      optionsRef.current.onFrame?.(data)
    })

    socket.on('error', (data: { message: string }) => {
      optionsRef.current.onError?.(data.message)
    })

    socket.on('connect_error', () => {
      setIsConnecting(false)
      optionsRef.current.onError?.('Connection failed')
    })
  }, [isConnecting])

  const joinRoom = useCallback(
    (roomId: string, userId: string, username: string) => {
      if (!socketRef.current?.connected) {
        optionsRef.current.onError?.('Not connected')
        return
      }
      socketRef.current.emit('join', { roomId, userId, username })
    },
    []
  )

  const leaveRoom = useCallback(() => {
    if (!socketRef.current?.connected) return
    socketRef.current.emit('leave')
  }, [])

  const sendFrame = useCallback(
    (landmarks: number[], timestamp: number) => {
      if (!socketRef.current?.connected) return
      socketRef.current.emit('frame', { landmarks, timestamp })
    },
    []
  )

  useEffect(() => {
    return () => {
      disconnect()
    }
  }, [disconnect])

  return {
    isConnected,
    isConnecting,
    connect,
    disconnect,
    joinRoom,
    leaveRoom,
    sendFrame,
  }
}
