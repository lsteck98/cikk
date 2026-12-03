import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    open: "/en",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api/home": process.env.CHURCH_NEWS_API_TARGET || "http://localhost:3000",
      "/api/church-news": process.env.CHURCH_NEWS_API_TARGET || "http://localhost:3000",
      "/api/service-perfecting": process.env.SERVICE_PERFECTING_API_TARGET || "http://localhost:3000",
      "/api/account": {
        target: process.env.ACCOUNT_API_TARGET || "http://localhost:3000",
        changeOrigin: false,
      },
      "/api/contact": process.env.CONTACT_API_TARGET || "http://localhost:3000",
    },
  },
})
