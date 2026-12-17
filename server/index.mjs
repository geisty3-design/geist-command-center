import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { handleApiRequest } from './api.mjs'

const PORT = Number(process.env.PORT || 5173)
const DIST_DIR = path.resolve(process.cwd(), 'dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
}

const server = http.createServer(async (req, res) => {
  if ((req.url || '').startsWith('/api/')) {
    return handleApiRequest(req, res)
  }

  const reqPath = (req.url || '/').split('?')[0]
  let filePath = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath)
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html')
  }

  const ext = path.extname(filePath)
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream')
  fs.createReadStream(filePath).pipe(res)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Geist Command Center running at http://localhost:${PORT}`)
})
