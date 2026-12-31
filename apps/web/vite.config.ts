import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// O app é servido pelo GitHub Pages em https://jonatasdeoliveira.github.io/bacen-quiz/
export default defineConfig({
  base: '/bacen-quiz/',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1200,
  },
})
