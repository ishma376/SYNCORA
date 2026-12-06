import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'SYNCORA',
        short_name: 'SYNCORA',
        display: 'standalone',
        start_url: '/',
        background_color: '#0b0b12',
        theme_color: '#0b0b12'
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,svg,png}']
      }
    })
  ],
  preview: { port: 5173, strictPort: true }
})
