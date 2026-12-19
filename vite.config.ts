import { cpSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Copies the folders the game loads by path at runtime into dist/, so the built app
 * (GitHub Pages now, Capacitor later) has the audio clips and pictures.
 */
function copyRuntimeFolders(folders: string[]): Plugin {
  return {
    name: 'copy-runtime-folders',
    apply: 'build',
    closeBundle() {
      for (const dir of folders) cpSync(dir, `dist/${dir}`, { recursive: true })
    },
  }
}

export default defineConfig({
  // Relative asset paths, so the build also works from file:// inside Capacitor.
  base: './',
  plugins: [react(), tailwindcss(), copyRuntimeFolders(['audio', 'assets'])],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
