// Studio notes: the studio at /studio posts notes to
// the local Vite server (dev or preview), which keeps them in
// AAA_HOME/projects/<id>/annotations: notes.json, notes.md (readable, grouped by
// item) and shots/<id>.jpg (the frame the note was written on).
// Only requests from this machine are served, and nothing outside that folder
// is written. The build itself carries none of this.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import {toolProject} from './project-scope'
import { failureOf } from '../apps/api/faults.ts'
import type { HomeOf } from '../apps/api/home.ts'
import { openJson } from '../apps/api/json.ts'
import { NOTE_ID, saveNote, type Note } from '../apps/api/notes.ts'
import { thisComputer } from './vite-home'
import { fromStudio } from './vite-local-guard'

const LIMIT = 12 * 1024 * 1024

function body(req: IncomingMessage): Promise<string> {
  return new Promise((done, fail) => {
    let size = 0
    const parts: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > LIMIT) {
        fail(new Error('too large'))
        req.destroy()
      } else parts.push(c)
    })
    req.on('end', () => done(Buffer.concat(parts).toString('utf-8')))
    req.on('error', fail)
  })
}

const send = (res: ServerResponse, code: number, data: unknown) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

async function handle(homeOf: HomeOf, req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = req.url ?? ''
  if (!url.startsWith('/__studio/notes')) return next()
  // Not another site open in the browser: same origin, and a POST with a JSON body (tools/vite-local-guard.ts).
  if (!fromStudio(req)) return send(res, 403, { error: 'local only' })
  try {
    const {id,legacy}=toolProject()
    const store = homeOf(req).notes(id, legacy)
    if (req.method === 'GET' && url.startsWith('/__studio/notes/shots/')) {
      const name = url.slice('/__studio/notes/shots/'.length).split('?')[0]
      const picture = name.endsWith('.jpg') && await store.picture(name.slice(0, -4))
      if (!picture) return send(res, 404, {})
      res.setHeader('Content-Type', 'image/jpeg')
      res.setHeader('Cache-Control', 'no-store')
      return res.end(picture)
    }
    if (req.method === 'GET') return send(res, 200, await store.load())
    if (req.method !== 'POST') return send(res, 405, {})
    const data = openJson(Buffer.from(await body(req))) as { note: Note; image?: string }
    const n = data.note
    if (!n || typeof n.text !== 'string' || !NOTE_ID.test(n.id)) return send(res, 400, { error: 'bad note' })
    if (data.image) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(data.image)
      if (!m) return send(res, 400, { error: 'bad image' })
      n.shot = await store.keepPicture(n.id, Buffer.from(m[1], 'base64'))
    }
    send(res, 200, await store.change((notes) => {
      const at = notes.findIndex((x) => x.id === n.id)
      if (at < 0) {
        n.updated = new Date().toISOString()
        notes.push(n)
        return n
      }
      if (!data.image) n.shot = notes[at].shot
      return (notes[at] = saveNote(notes[at], n)) // with n.updated as it was sent: how old the copy is
    }))
  } catch (e) {
    const no = failureOf(e)
    send(res, no?.status ?? 500, { error: String(e), ...(no && { code: no.code, message: no.message, hint: no.hint }) })
  }
}

export function studioNotes(homeOf: HomeOf = thisComputer): Plugin {
  return {
    name: 'studio-notes',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handle(homeOf, req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handle(homeOf, req, res, next))
    },
  }
}
