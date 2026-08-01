import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath, URL } from 'node:url'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { createBrixyResponse, NVIDIA_MODEL } from './server/brixy.js'

async function readJson(request: IncomingMessage): Promise<unknown> {
  let raw = ''
  for await (const chunk of request) {
    raw += String(chunk)
    if (raw.length > 96_000) throw new Error('Request too large')
  }
  return raw ? JSON.parse(raw) : {}
}

async function readNvidiaKey(): Promise<string | undefined> {
  if (process.env.BRIXY_FORCE_LOCAL === '1') return undefined
  const fromEnvironment = process.env.NVIDIA_API_KEY?.trim()
  if (fromEnvironment) return fromEnvironment
  try {
    const raw = await readFile(fileURLToPath(new URL('./NVIDIA_API_KEY.txt', import.meta.url)), 'utf8')
    return raw.split(/\r?\n/).map((line) => line.trim())
      .find((line) => line && !line.startsWith('#'))
  } catch {
    return undefined
  }
}

async function writeResponse(source: Response, target: ServerResponse): Promise<void> {
  target.statusCode = source.status
  source.headers.forEach((value, key) => target.setHeader(key, value))
  if (!source.body) {
    target.end()
    return
  }
  const reader = source.body.getReader()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    target.write(Buffer.from(value))
  }
  target.end()
}

function brixyAgentProxy(): Plugin {
  const middleware = async (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const path = request.url?.split('?')[0]
    if (path !== '/api/brixy') {
      next()
      return
    }
    response.setHeader('Cache-Control', 'no-store')
    const apiKey = await readNvidiaKey()
    if (request.method === 'GET') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(JSON.stringify({ configured: Boolean(apiKey), model: NVIDIA_MODEL }))
      return
    }
    if (request.method !== 'POST') {
      response.statusCode = 405
      response.end('Method not allowed')
      return
    }
    if (!request.headers['content-type']?.includes('application/json')) {
      response.statusCode = 415
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(JSON.stringify({ error: 'Content-Type must be application/json.' }))
      return
    }
    try {
      await writeResponse(await createBrixyResponse(await readJson(request), apiKey), response)
    } catch {
      response.statusCode = 400
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(JSON.stringify({ error: 'Invalid request.' }))
    }
  }

  return {
    name: 'brixy-agent-proxy',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), brixyAgentProxy()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: './src/test/setup.ts',
    restoreMocks: true,
  },
})
