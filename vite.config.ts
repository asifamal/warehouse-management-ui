import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.API_BASE_URL': JSON.stringify(
      process.env.API_BASE_URL ||
      process.env.VITE_API_BASE_URL ||
      process.env.REACT_APP_API_BASE_URL ||
      '',
    ),
  },
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT || 5173),
  },
})
