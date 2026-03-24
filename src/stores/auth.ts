/**
 * Auth Store using Zustand
 * Manages user authentication state and token persistence
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/types'

interface AuthStore {
  user: User | null
  token: string | null
  isLoggedIn: boolean
  login: (user: User, token: string) => void
  logout: () => void
  setUser: (user: User) => void
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isLoggedIn: false,

      login: (user, token) => {
        set({ user, token, isLoggedIn: true })
      },

      logout: () => {
        set({ user: null, token: null, isLoggedIn: false })
      },

      setUser: (user) => {
        set({ user })
      },
    }),
    {
      name: 'facecloud-auth',
    }
  )
)

// API helper with auth
export async function apiRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = useAuthStore.getState().token

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers,
  })

  // Handle 401 - token expired
  if (response.status === 401) {
    useAuthStore.getState().logout()
    window.location.href = '/'
  }

  return response
}
