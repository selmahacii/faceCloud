/**
 * FaceCloud Real-time Room Service
 * 
 * WebSocket server for multi-user face cloud sharing.
 * Users can join rooms and see each other's face point clouds in real-time.
 * 
 * Protocol:
 *   Client → Server:
 *     - join: { roomId, userId, username }
 *     - frame: { landmarks: number[], timestamp: number }
 *     - leave: {}
 * 
 *   Server → Client:
 *     - room-state: { roomId, members: Member[] }
 *     - user-joined: { userId, username }
 *     - user-left: { userId, username }
 *     - frame: { userId, username, landmarks, timestamp }
 *     - error: { message }
 */

import { createServer } from 'http'
import { Server, Socket } from 'socket.io'

const httpServer = createServer()
const io = new Server(httpServer, {
  path: '/',
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
})

// Types
interface RoomMember {
  userId: string
  username: string
  socketId: string
}

interface Room {
  id: string
  members: Map<string, RoomMember>
}

// Room storage: roomId → Room
const rooms = new Map<string, Room>()
const MAX_USERS_PER_ROOM = 10

// Socket to room mapping
const socketToRoom = new Map<string, string>()
const socketToUser = new Map<string, RoomMember>()

function getOrCreateRoom(roomId: string): Room {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, { id: roomId, members: new Map() })
    console.log(`Created room: ${roomId}`)
  }
  return rooms.get(roomId)!
}

function deleteRoomIfEmpty(roomId: string) {
  const room = rooms.get(roomId)
  if (room && room.members.size === 0) {
    rooms.delete(roomId)
    console.log(`Deleted empty room: ${roomId}`)
  }
}

function broadcastToRoom(roomId: string, event: string, data: any, excludeSocketId?: string) {
  const room = rooms.get(roomId)
  if (!room) return

  for (const member of room.members.values()) {
    if (member.socketId !== excludeSocketId) {
      io.to(member.socketId).emit(event, data)
    }
  }
}

io.on('connection', (socket: Socket) => {
  console.log(`Client connected: ${socket.id}`)

  // Join a room
  socket.on('join', (data: { roomId: string; userId: string; username: string }) => {
    const { roomId, userId, username } = data

    if (!roomId || !userId || !username) {
      socket.emit('error', { message: 'Missing required fields: roomId, userId, username' })
      return
    }

    const room = getOrCreateRoom(roomId)

    // Check room capacity
    if (room.members.size >= MAX_USERS_PER_ROOM) {
      socket.emit('error', { message: `Room full (max ${MAX_USERS_PER_ROOM} users)` })
      return
    }

    // Check if user already in room
    if (room.members.has(userId)) {
      socket.emit('error', { message: 'User already in room' })
      return
    }

    // Add member to room
    const member: RoomMember = {
      userId,
      username,
      socketId: socket.id,
    }
    room.members.set(userId, member)
    socketToRoom.set(socket.id, roomId)
    socketToUser.set(socket.id, member)

    console.log(`${username} joined room ${roomId} (${room.members.size} members)`)

    // Send room state to new member
    const otherMembers = Array.from(room.members.values())
      .filter(m => m.userId !== userId)
      .map(m => ({ userId: m.userId, username: m.username }))

    socket.emit('room-state', {
      roomId,
      members: otherMembers,
    })

    // Notify others of new member
    broadcastToRoom(roomId, 'user-joined', {
      userId,
      username,
    }, socket.id)
  })

  // Receive and broadcast face frame
  socket.on('frame', (data: { landmarks: number[]; timestamp: number }) => {
    const roomId = socketToRoom.get(socket.id)
    const member = socketToUser.get(socket.id)

    if (!roomId || !member) {
      socket.emit('error', { message: 'Not in a room' })
      return
    }

    // Broadcast frame to other room members
    broadcastToRoom(roomId, 'frame', {
      userId: member.userId,
      username: member.username,
      landmarks: data.landmarks,
      timestamp: data.timestamp,
    }, socket.id)
  })

  // Leave room
  socket.on('leave', () => {
    handleLeave(socket)
  })

  // Handle disconnect
  socket.on('disconnect', () => {
    handleLeave(socket)
    console.log(`Client disconnected: ${socket.id}`)
  })

  // Error handling
  socket.on('error', (error) => {
    console.error(`Socket error (${socket.id}):`, error)
  })
})

function handleLeave(socket: Socket) {
  const roomId = socketToRoom.get(socket.id)
  const member = socketToUser.get(socket.id)

  if (roomId && member) {
    const room = rooms.get(roomId)
    if (room) {
      room.members.delete(member.userId)
      console.log(`${member.username} left room ${roomId} (${room.members.size} members)`)

      // Notify others
      broadcastToRoom(roomId, 'user-left', {
        userId: member.userId,
        username: member.username,
      })

      // Clean up empty room
      deleteRoomIfEmpty(roomId)
    }
  }

  socketToRoom.delete(socket.id)
  socketToUser.delete(socket.id)
}

const PORT = 3003
httpServer.listen(PORT, () => {
  console.log(`FaceCloud Room Service running on port ${PORT}`)
})

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Received SIGTERM signal, shutting down...')
  httpServer.close(() => {
    console.log('Server closed')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('Received SIGINT signal, shutting down...')
  httpServer.close(() => {
    console.log('Server closed')
    process.exit(0)
  })
})
