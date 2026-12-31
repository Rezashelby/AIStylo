/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  // scripts/prerender.mjs reads it to find each page's files.
  build: { manifest: true },
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
