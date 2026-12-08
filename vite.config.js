import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// PORT es el puerto de la API (el mismo que usa server/index.js)
const API = `http://localhost:${process.env.PORT || 3001}`

export default defineConfig({
  plugins: [react()],
  server: {
    // Las llamadas a /api van al servidor Express (server/index.js)
    proxy: { '/api': API, '/uploads': API },
  },
})
