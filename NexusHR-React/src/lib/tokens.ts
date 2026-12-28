// Where we keep the two JWT tokens.
//
// Access token  -> only in memory (a normal variable). It is short-lived (15 min).
//                  Keeping it out of localStorage means a script injected into the page
//                  can't easily steal it.
// Refresh token -> localStorage, so the user stays logged in after pressing F5.
//                  On reload we use it to ask the backend for a new access token.

const REFRESH_KEY = 'nexushr-refresh-token'

let accessToken: string | null = null

// Who wants to know when the access token changes (the live notification connection)
const listeners = new Set<(token: string | null) => void>()

// Returns a function that stops listening
export function onAccessTokenChange(listener: (token: string | null) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getAccessToken() {
  return accessToken
}

export function setAccessToken(token: string | null) {
  if (token === accessToken) return
  accessToken = token
  listeners.forEach((listener) => listener(token))
}

export function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}

export function setRefreshToken(token: string | null) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token)
    else localStorage.removeItem(REFRESH_KEY)
  } catch {
    // localStorage can be blocked (private mode); the user just won't stay logged in.
  }
}

export function clearTokens() {
  setAccessToken(null)
  setRefreshToken(null)
}
