import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { offlineSite } from './build/offline.ts'

export default defineConfig({
  // Relative asset paths, so the build also works from file:// inside Capacitor.
  base: './',
  plugins: [react(), tailwindcss(), offlineSite(['audio', 'assets'])],
  build: {
    rolldownOptions: {
      output: {
        // React and the 95 bundled word pictures change rarely: in files of their own they are not
        // downloaded again with every update of the game. sw.js lists every file by itself.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules/ },
            { name: 'pictures', test: /assets[\\/]words/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'build/**/*.test.ts'],
  },
})
