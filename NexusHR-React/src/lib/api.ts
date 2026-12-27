import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { clearTokens, getAccessToken, getRefreshToken, setAccessToken, setRefreshToken } from './tokens'
import type { ApiResponse } from '../types/api'

// ONE axios instance for the whole app. Every page calls the backend through this.
// baseURL is empty in development (Vite proxy sends /api to the gateway on 8080).
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  headers: { 'Content-Type': 'application/json' },
})

// Our backend wraps answers like { success, message, data: {...} }.
// unwrap() returns the "data" part, or the whole body if there is no wrapper.
export function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'data' in body) {
    return (body as { data: T }).data
  }
  return body as T
}

// Pulls a readable message out of any error, for showing on screen.
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError(error)) {
    // 403 = logged in, but not allowed. Login is different: there, 403 means "account not active",
    // so we keep the backend's own message for it.
    const isLogin = error.config?.url?.includes('/api/auth/login')
    if (error.response?.status === 403 && !isLogin) return 'You don’t have permission to do this.'

    const body = error.response?.data as { message?: string; error?: string } | undefined
    if (body?.message) return body.message
    if (!error.response) return 'Cannot reach the server. Is the API gateway running on port 8080?'
  }
  return fallback
}

// GET a URL and return only the "data" part of our ApiResponse wrapper.
// No data = null (never undefined, because TanStack Query treats undefined as an error).
export async function getData<T>(url: string, params?: Record<string, string | number>): Promise<T | null> {
  const res = await api.get<ApiResponse<T | null> | null>(url, { params })
  return res.data?.data ?? null
}

// The same for lists: no data = an empty list, so pages can always use .map, .find and .length
export async function getList<T>(url: string, params?: Record<string, string | number>): Promise<T[]> {
  return (await getData<T[]>(url, params)) ?? []
}

// Downloads a file (e.g. a PDF) and lets the browser save it. A plain <a href> can't do this,
// because the request needs our Authorization header.
export async function downloadFile(url: string, fallbackName: string) {
  try {
    const res = await api.get<Blob>(url, { responseType: 'blob' })
    // The backend sends the name like this: attachment; filename="Payslip-....pdf"
    const header = String(res.headers['content-disposition'] ?? '')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(res.data)
    link.download = /filename="?([^";]+)"?/.exec(header)?.[1] ?? fallbackName
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000) // free the memory after the download has started
  } catch (error) {
    // We asked for a file, so an error answer is a Blob too. Turn it back into JSON for errorMessage().
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      const text = await error.response.data.text()
      try {
        error.response.data = JSON.parse(text)
      } catch {
        // not JSON: errorMessage() shows its general text
      }
    }
    throw error
  }
}

// True when the backend answered 404, e.g. "No employee profile found".
// Some screens show this as "nothing here yet" instead of an error.
export function isNotFound(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 404
}

export interface TokenPair {
  accessToken: string
  refreshToken?: string
}

// ---------- 1. Before every request: attach "Authorization: Bearer <token>" ----------
api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ---------- 2. Refresh logic ----------
// If 5 requests fail at the same moment, we want ONE refresh call, not 5.
// So we remember the running refresh in this variable and everyone waits for it.
let refreshing: Promise<string> | null = null

export function refreshAccessToken(): Promise<string> {
  if (!refreshing) {
    const refreshToken = getRefreshToken()
    refreshing = (
      refreshToken
        ? // plain axios (not "api"), so this call doesn't go through the interceptors again
          axios.post(`${api.defaults.baseURL}/api/auth/refresh-token`, { refreshToken })
        : Promise.reject(new Error('No refresh token'))
    )
      .then((res) => {
        const tokens = unwrap<TokenPair>(res.data)
        setAccessToken(tokens.accessToken)
        if (tokens.refreshToken) setRefreshToken(tokens.refreshToken) // backend may rotate it
        return tokens.accessToken
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

// Called when the session can't be saved: clear tokens and go to the login page
// with a message. This is the "proper message" for 401 after logout or expiry.
export function endSession(reason: 'expired' | 'logged-out' = 'expired') {
  clearTokens()
  const target = reason === 'expired' ? '/login?session=expired' : '/login'
  if (window.location.pathname !== '/login') window.location.assign(target)
}

// ---------- 3. After every response: if 401, try one refresh, then retry ----------
type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean }

const NO_RETRY = ['/api/auth/login', '/api/auth/refresh-token', '/api/auth/logout', '/api/auth/register']

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined
    const status = error.response?.status
    const isAuthCall = NO_RETRY.some((path) => original?.url?.includes(path))

    // 401 = the token is missing, expired or blocked, so a new token can help.
    // 403 = wrong role. A new token has the same role, so we never refresh or log out for it.
    if (status === 401 && original && !original._retried && !isAuthCall && getRefreshToken()) {
      original._retried = true
      try {
        const newToken = await refreshAccessToken()
        original.headers.Authorization = `Bearer ${newToken}`
        return api(original) // try the same request again with the new token
      } catch {
        endSession('expired')
      }
    }
    return Promise.reject(error)
  },
)
