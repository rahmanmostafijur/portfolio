import { fileURLToPath, URL } from 'node:url'
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Only pure logic is unit-tested (no DOM needed); WebGL output is checked by eye
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
