import { Client, ReconnectionTimeMode } from '@stomp/stompjs'
import { refreshAccessToken } from './api'
import { getAccessToken, onAccessTokenChange } from './tokens'
import type { Notification } from '../types/selfService'

// Real-time notifications: STOMP (simple text messages) over a WebSocket (a connection that stays open).
// The server checks our JWT only once, in the CONNECT message.

// Opens the connection and returns a function that closes it.
// onMissed: we were offline for a moment, so the list should be loaded again.
export function connectNotifications({ onMessage, onMissed }: {
  onMessage: (notification: Notification) => void
  onMissed: () => void
}) {
  let stopped = false
  let wasClosed = false

  const client = new Client({
    brokerURL: `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`,

    // Connection lost: try again after 2s, 4s, 8s ... but never wait longer than 1 minute
    reconnectDelay: 2000,
    maxReconnectDelay: 60_000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,

    // Runs before EVERY connect, also a reconnect, so we always send the current token
    beforeConnect: async () => {
      if (isExpired(getAccessToken())) {
        // If this fails (e.g. the server is down) the connect fails too, and the client tries again later
        await refreshAccessToken().catch(() => undefined)
      }
      client.connectHeaders = { Authorization: `Bearer ${getAccessToken() ?? ''}` }
    },

    onConnect: () => {
      client.subscribe('/user/queue/notifications', (message) => {
        try {
          onMessage(JSON.parse(message.body) as Notification)
        } catch {
          onMissed() // unreadable message: load the list instead
        }
      })
      if (wasClosed) onMissed()
      wasClosed = false
    },
    onWebSocketClose: () => {
      wasClosed = true
    },
  })

  // The access token was refreshed: connect again with the new one.
  // Not connected right now? Then beforeConnect takes the new token by itself.
  const stopListening = onAccessTokenChange((token) => {
    if (!token || !client.connected) return
    void client.deactivate().then(() => {
      if (!stopped) client.activate()
    })
  })

  client.activate()

  return () => {
    stopped = true
    stopListening()
    void client.deactivate()
  }
}

// A JWT is "header.payload.signature". The payload holds "exp": the end time in seconds.
function isExpired(token: string | null) {
  if (!token) return true
  try {
    const payload = JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number }
    return payload.exp !== undefined && payload.exp * 1000 < Date.now() + 10_000
  } catch {
    return false // can't read it: let the server decide
  }
}
