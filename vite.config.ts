import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { offlineSite } from './build/offline.ts'

export default defineConfig({
  // Relative asset paths, so the build also works from file:// inside Capacitor.
  base: './',
  plugins: [react(), tailwindcss(), offlineSite(['audio', 'assets'])],
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'build/**/*.test.ts'],
  },
})
