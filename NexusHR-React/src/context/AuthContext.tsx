import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, endSession, refreshAccessToken, unwrap, type TokenPair } from '../lib/api'
import { clearTokens, getAccessToken, getRefreshToken, setAccessToken, setRefreshToken } from '../lib/tokens'

// What GET /api/auth/me returns. Fields are optional because we only use what we need.
export interface CurrentUser {
  id?: number | string
  email: string
  fullName?: string
  name?: string
  roles?: string[]
}

interface AuthState {
  user: CurrentUser | null
  loading: boolean // true while we check "is this person still logged in?" on page load
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

async function fetchMe() {
  const res = await api.get('/api/auth/me')
  return unwrap<CurrentUser>(res.data)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  // On page load / F5: if we have a refresh token, get a new access token, then load the user.
  useEffect(() => {
    if (!getRefreshToken()) {
      setLoading(false)
      return
    }
    refreshAccessToken()
      .then(fetchMe)
      .then(setUser)
      .catch(() => clearTokens())
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post('/api/auth/login', { email, password })
    const tokens = unwrap<TokenPair>(res.data)
    setAccessToken(tokens.accessToken)
    setRefreshToken(tokens.refreshToken ?? null)
    setUser(await fetchMe())
  }, [])

  // Matches our backend: refresh token in the body + access token in the header,
  // so the backend deletes the refresh token AND blocks the access token in Redis.
  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken()
    try {
      if (refreshToken && getAccessToken()) await api.post('/api/auth/logout', { refreshToken })
    } catch {
      // Even if the server call fails, we still log the user out on this browser.
    }
    setUser(null)
    endSession('logged-out')
  }, [])

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

// Small helpers used by the UI
export function displayName(user: CurrentUser | null) {
  return user?.fullName || user?.name || user?.email?.split('@')[0] || 'there'
}

export function initials(name: string) {
  return name
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}
