// The Studio's endpoints on the local Vite server (notes, Charakuru) serve only the Studio's
// own page or a tool on this machine, never another site open in the same browser.
import type { IncomingMessage } from 'node:http'

/** From this machine's loopback address. A hosted Studio (below) listens there when a login proxy stands before it, and to
 *  everybody when it asks who they are itself (apps/host/people.ts): there the address says nothing. */
export function local(req: IncomingMessage) {
  if (hosted()) return true
  const a = req.socket.remoteAddress ?? ''
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'
}

const HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/

/**
 * The one address of a hosted Studio (AAA_ORIGIN, set only for apps/host), instead of this machine's names. Its login
 * proxy runs beside it, so a request still comes over loopback; what changes is the Host and the Origin it carries.
 */
const hosted = () => (process.env.AAA_ORIGIN ? new URL(process.env.AAA_ORIGIN) : undefined)

/**
 * Same origin as the server: the Host is this machine's or the hosted address (no DNS rebinding), and an Origin
 * or Sec-Fetch-Site, when the browser sends one, says same origin. Tools (no such headers) pass.
 */
export function sameSite(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  const address = hosted()
  if (address ? host !== address.host : !HOST.test(host)) return false
  const origin = req.headers.origin
  if (origin && origin !== (address ? address.origin : `http://${host}`)) return false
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
