import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { handleApiRequest } from './server/api.mjs'

function geistSqliteApiPlugin(): Plugin {
  return {
    name: 'geist-sqlite-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/api/')) {
          void handleApiRequest(req, res)
          return
        }
        next()
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), geistSqliteApiPlugin()],
  server: {
    port: 5173,
    host: true,
  },
})
