import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vite = the tool that runs our React app on http://localhost:5173
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Any call that starts with /api is forwarded to the API gateway (port 8080).
    // Because of this, the browser thinks frontend and backend are the same site,
    // so we don't get CORS errors while developing.
    proxy: {
      '/api': 'http://localhost:8080',
      // Live notifications: a WebSocket, so the proxy needs ws: true
      '/ws': { target: 'http://localhost:8080', ws: true },
    },
  },
})
