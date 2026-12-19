// The Studio's endpoints on the local Vite server (notes, Charakuru) serve only the Studio's
// own page or a tool on this machine, never another site open in the same browser.
import type { IncomingMessage } from 'node:http'

/** From this machine's loopback address. */
export function local(req: IncomingMessage) {
  const a = req.socket.remoteAddress ?? ''
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'
}

const HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/

/**
 * Same origin as the server: the Host is this machine's (no DNS rebinding), and an Origin
 * or Sec-Fetch-Site, when the browser sends one, says same origin. Tools (no such headers) pass.
 */
export function sameSite(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  if (!HOST.test(host)) return false
  const origin = req.headers.origin
  if (origin && origin !== `http://${host}`) return false
  const site = req.headers['sec-fetch-site']
  return !site || site === 'same-origin' || site === 'none'
}

/**
 * A POST another origin cannot send without a CORS preflight, which these servers never
 * answer: a JSON body, or the X-Studio header.
 */
export function preflighted(req: IncomingMessage) {
  if (req.method !== 'POST') return true
  return req.headers['x-studio'] === '1' || /^application\/json\b/i.test(req.headers['content-type'] ?? '')
}

export const fromStudio = (req: IncomingMessage) => local(req) && sameSite(req) && preflighted(req)
