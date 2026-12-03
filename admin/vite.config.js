import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

export default defineConfig(({ mode }) => {
  const backendDir = fileURLToPath(new URL('../backend', import.meta.url))
  const { ADMIN_USERS_TOKEN } = loadEnv(mode, backendDir, 'ADMIN_USERS_TOKEN')
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: {
      open: "/en/admin",
      port: 5174,
      strictPort: true,
      proxy: {
        [String.raw`^/api/admin/(users|events|offerings|church-news)(?:/|\?|$)`]: {
          target: process.env.ADMIN_API_TARGET || "http://localhost:3000",
          headers: { "X-Cikk-Admin-Users": ADMIN_USERS_TOKEN || "" },
          bypass(req) {
            const site = req.headers['sec-fetch-site']
            if (!loopback.has(req.socket.remoteAddress) || (site && site !== 'same-origin')) return false
          },
        },
        "/api/account/me": process.env.ADMIN_API_TARGET || "http://localhost:3000",
        "/api/admin/service-perfecting": process.env.ADMIN_API_TARGET || "http://localhost:3000",
      },
    },
  }
})
