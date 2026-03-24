/**
 * Room Store using Zustand
 * Manages real-time room state for multi-user face cloud sharing
 */

import { create } from 'zustand'
import type { RoomMember } from '@/types'

interface RoomStore {
  roomId: string | null
  members: RoomMember[]
  isConnected: boolean
  isConnecting: boolean
  error: string | null

  setRoomId: (roomId: string | null) => void
  setMembers: (members: RoomMember[]) => void
  addMember: (member: RoomMember) => void
  removeMember: (userId: string) => void
  setConnected: (connected: boolean) => void
  setConnecting: (connecting: boolean) => void
  setError: (error: string | null) => void
  reset: () => void
}

export const useRoomStore = create<RoomStore>((set) => ({
  roomId: null,
  members: [],
  isConnected: false,
  isConnecting: false,
  error: null,

  setRoomId: (roomId) => set({ roomId }),
  setMembers: (members) => set({ members }),
  addMember: (member) =>
    set((state) => ({
      members: [...state.members.filter((m) => m.userId !== member.userId), member],
    })),
  removeMember: (userId) =>
    set((state) => ({
      members: state.members.filter((m) => m.userId !== userId),
    })),
  setConnected: (connected) => set({ isConnected: connected, isConnecting: false }),
  setConnecting: (connecting) => set({ isConnecting: connecting }),
  setError: (error) => set({ error, isConnecting: false }),
  reset: () =>
    set({
      roomId: null,
      members: [],
      isConnected: false,
      isConnecting: false,
      error: null,
    }),
}))
