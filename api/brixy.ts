/// <reference types="node" />

import type { IncomingMessage, ServerResponse } from 'node:http'
import { createBrixyResponse, NVIDIA_MODEL } from '../server/brixy.js'

const RATE_WINDOW_MS = 60_000
const RATE_LIMIT = 30
const requestsByAddress = new Map<string, { count: number; resetAt: number }>()

function header(request: IncomingMessage, name: string): string | undefined {
  const value = request.headers[name]
  return Array.isArray(value) ? value[0] : value
}

function sameOrigin(request: IncomingMessage): boolean {
  const origin = header(request, 'origin')
  if (!origin) return true
  const host = header(request, 'x-forwarded-host') ?? header(request, 'host')
  if (!host) return false
  const protocol = header(request, 'x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
  return origin === `${protocol}://${host}`
}

function withinRateLimit(request: IncomingMessage): { allowed: boolean; retryAfter: number } {
  const forwarded = header(request, 'x-forwarded-for')?.split(',')[0]?.trim()
  const address = forwarded || request.socket.remoteAddress || 'unknown'
  const now = Date.now()
  const current = requestsByAddress.get(address)
  if (!current || current.resetAt <= now) {
    requestsByAddress.set(address, { count: 1, resetAt: now + RATE_WINDOW_MS })
    if (requestsByAddress.size > 512) {
      for (const [key, entry] of requestsByAddress) {
        if (entry.resetAt <= now) requestsByAddress.delete(key)
      }
    }
    return { allowed: true, retryAfter: 0 }
  }
  current.count += 1
  return { allowed: current.count <= RATE_LIMIT, retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1_000)) }
}

function error(response: ServerResponse, status: number, message: string): void {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify({ error: message }))
}

async function readBody(request: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (request.body !== undefined) return request.body
  let raw = ''
  for await (const chunk of request) {
    raw += String(chunk)
    if (raw.length > 96_000) throw new Error('Request too large')
  }
  return raw ? JSON.parse(raw) : {}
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
    target.write(value)
  }
  target.end()
}

export default async function handler(request: IncomingMessage & { body?: unknown }, response: ServerResponse) {
  response.setHeader('Cache-Control', 'no-store')
  if (request.method === 'GET') {
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.end(JSON.stringify({ configured: Boolean(process.env.NVIDIA_API_KEY?.trim()), model: NVIDIA_MODEL }))
    return
  }
  if (request.method !== 'POST') {
    error(response, 405, 'Method not allowed.')
    return
  }
  if (!sameOrigin(request)) {
    error(response, 403, 'Cross-origin requests are not allowed.')
    return
  }
  if (!header(request, 'content-type')?.includes('application/json')) {
    error(response, 415, 'Content-Type must be application/json.')
    return
  }
  const rate = withinRateLimit(request)
  if (!rate.allowed) {
    response.setHeader('Retry-After', String(rate.retryAfter))
    error(response, 429, 'BRIXY is receiving too many requests. Try again shortly.')
    return
  }
  try {
    await writeResponse(
      await createBrixyResponse(await readBody(request), process.env.NVIDIA_API_KEY?.trim()),
      response,
    )
  } catch {
    error(response, 400, 'Invalid request.')
  }
}
