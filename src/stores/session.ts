/**
 * Session Store using Zustand
 * Manages recording sessions state
 */

import { create } from 'zustand'
import type { RecordingSession } from '@/types'
import { apiRequest } from './auth'

interface SessionStore {
  sessions: RecordingSession[]
  currentSession: RecordingSession | null
  isLoading: boolean
  error: string | null

  fetchSessions: (page?: number, perPage?: number) => Promise<void>
  fetchSession: (id: string) => Promise<void>
  createSession: (title?: string, description?: string) => Promise<RecordingSession | null>
  updateSession: (id: string, data: Partial<RecordingSession>) => Promise<void>
  deleteSession: (id: string) => Promise<void>
  setCurrentSession: (session: RecordingSession | null) => void
  clearError: () => void
}

export const useSessionStore = create<SessionStore>((set, get) => ({
  sessions: [],
  currentSession: null,
  isLoading: false,
  error: null,

  fetchSessions: async (page = 1, perPage = 20) => {
    set({ isLoading: true, error: null })
    try {
      const response = await apiRequest(`/sessions?page=${page}&perPage=${perPage}`)
      if (!response.ok) throw new Error('Failed to fetch sessions')
      const data = await response.json()
      set({ sessions: data.items, isLoading: false })
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false })
    }
  },

  fetchSession: async (id: string) => {
    set({ isLoading: true, error: null })
    try {
      const response = await apiRequest(`/sessions/${id}`)
      if (!response.ok) throw new Error('Failed to fetch session')
      const session = await response.json()
      set({ currentSession: session, isLoading: false })
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false })
    }
  },

  createSession: async (title, description) => {
    set({ isLoading: true, error: null })
    try {
      const response = await apiRequest('/sessions', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      })
      if (!response.ok) throw new Error('Failed to create session')
      const session = await response.json()
      set((state) => ({
        sessions: [session, ...state.sessions],
        isLoading: false,
      }))
      return session
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false })
      return null
    }
  },

  updateSession: async (id, data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await apiRequest(`/sessions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      })
      if (!response.ok) throw new Error('Failed to update session')
      const updated = await response.json()
      set((state) => ({
        sessions: state.sessions.map((s) => (s.id === id ? updated : s)),
        currentSession: state.currentSession?.id === id ? updated : state.currentSession,
        isLoading: false,
      }))
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false })
    }
  },

  deleteSession: async (id) => {
    set({ isLoading: true, error: null })
    try {
      const response = await apiRequest(`/sessions/${id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Failed to delete session')
      set((state) => ({
        sessions: state.sessions.filter((s) => s.id !== id),
        currentSession: state.currentSession?.id === id ? null : state.currentSession,
        isLoading: false,
      }))
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false })
    }
  },

  setCurrentSession: (session) => {
    set({ currentSession: session })
  },

  clearError: () => {
    set({ error: null })
  },
}))
