import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        invitation: resolve(import.meta.dirname, 'letter/index.html'),
        study: resolve(import.meta.dirname, 'letter/type.html'),
      },
    },
  },
})
