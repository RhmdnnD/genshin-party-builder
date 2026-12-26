import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [react()],
  // Port tetap, karena browser menyimpan roster terpisah untuk setiap alamat.
  preview: { port: 4173, strictPort: true },
  // Data tim ikut di dalam bundel (sekitar 150 kB setelah dikompres).
  build: { chunkSizeWarningLimit: 1500 },
  test: { globals: true, include: ['tests/**/*.test.{ts,tsx}'], setupFiles: ['tests/setup.ts'] },
})
