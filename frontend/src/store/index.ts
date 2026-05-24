import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, SiteConfig } from '../types'
import { authApi, configApi } from '../api'

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  notifCount: number
  notifViewed: boolean
  login: (token: string, user: User) => void
  logout: () => void
  loadUser: () => Promise<void>
  addNotification: () => void
  setNotifCount: (count: number) => void
  markNotifViewed: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      notifCount: 0,
      notifViewed: false,
      login: (token, user) => {
        localStorage.setItem('token', token)
        set({ token, user, isAuthenticated: true })
      },
      logout: () => {
        localStorage.removeItem('token')
        set({ token: null, user: null, isAuthenticated: false, notifCount: 0, notifViewed: false })
      },
      loadUser: async () => {
        try {
          const { data } = await authApi.me()
          set({ user: data.data, isAuthenticated: true })
        } catch (err: any) {
          if (err.response?.status === 401) {
            localStorage.removeItem('token')
          }
          set({ user: null, isAuthenticated: false })
        }
      },
      addNotification: () => {
        set((state) => ({ notifCount: state.notifCount + 1, notifViewed: false }))
      },
      setNotifCount: (count) => {
        set({ notifCount: count })
      },
      markNotifViewed: () => {
        set({ notifCount: 0, notifViewed: true })
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token, notifCount: state.notifCount, notifViewed: state.notifViewed }),
    }
  )
)

interface ConfigState {
  config: SiteConfig | null
  loading: boolean
  loadConfig: () => Promise<void>
  updateConfig: (config: Partial<SiteConfig>) => void
}

export const useConfigStore = create<ConfigState>((set) => ({
  config: null,
  loading: false,
  loadConfig: async () => {
    set({ loading: true })
    try {
      const { data } = await configApi.getSiteConfig()
      set({ config: data.data, loading: false })
    } catch {
      set({ loading: false })
    }
  },
  updateConfig: (config) =>
    set((state) => ({
      config: state.config ? { ...state.config, ...config } : null,
    })),
}))
