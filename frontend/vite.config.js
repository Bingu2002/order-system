import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Where the site lives on its web server.
  // GitHub Pages serves it at https://<user>.github.io/order-system/,
  // so the deploy workflow sets VITE_BASE=/order-system/.
  // Everywhere else (npm run dev, Docker, Kubernetes) it stays "/".
  base: process.env.VITE_BASE || '/',
})
