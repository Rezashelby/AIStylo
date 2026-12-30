import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  // scripts/prerender.mjs reads it to find each page's files.
  build: { manifest: true },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
