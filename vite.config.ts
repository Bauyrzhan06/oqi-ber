import { cpSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Copies the folders the game loads by path at runtime into dist/, so the built site
 * (GitHub Pages now, Capacitor later) has the audio clips, pictures and the old game.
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
  // Relative asset paths, so the build works under /oqi-ber/ on GitHub Pages and from file:// in Capacitor.
  base: './',
  plugins: [react(), tailwindcss(), copyRuntimeFolders(['audio', 'assets', 'legacy'])],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
