// Studio notes: the studio at /studio posts notes to
// the local Vite server (dev or preview), which keeps them in
// AAA_HOME/projects/<id>/annotations: notes.json, notes.md (readable, grouped by
// item) and shots/<id>.jpg (the frame the note was written on).
// Only requests from this machine are served, and nothing outside that folder
// is written. The build itself carries none of this.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import {toolProject} from './project-scope'
import { notesStore } from './studio-notes-core.mjs'
import { fromStudio } from './vite-local-guard'

const LIMIT = 12 * 1024 * 1024

export interface Note {
  id: string
  created: string
  updated: string
  status: 'new' | 'working' | 'fixed' | 'done' | 'reopened'
  text: string
  item: string
  itemName: string
  shot?: string
  [key: string]: unknown
}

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

const ID = /^n\d{8}-\d{6}-[a-z0-9]{3}$/

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = req.url ?? ''
  if (!url.startsWith('/__studio/notes')) return next()
  // Not another site open in the browser: same origin, and a POST with a JSON body (tools/vite-local-guard.ts).
  if (!fromStudio(req)) return send(res, 403, { error: 'local only' })
  try {
    const {id,legacy}=toolProject()
    const {SHOTS,load,save}=notesStore(id,legacy)
    if (req.method === 'GET' && url.startsWith('/__studio/notes/shots/')) {
      const name = url.slice('/__studio/notes/shots/'.length).split('?')[0]
      if (!/^n\d{8}-\d{6}-[a-z0-9]{3}\.jpg$/.test(name)) return send(res, 404, {})
      const file = resolve(SHOTS, name)
      if (!existsSync(file)) return send(res, 404, {})
      res.setHeader('Content-Type', 'image/jpeg')
      res.setHeader('Cache-Control', 'no-store')
      return res.end(readFileSync(file))
    }
    if (req.method === 'GET') return send(res, 200, load())
    if (req.method !== 'POST') return send(res, 405, {})
    const data = JSON.parse(await body(req)) as { note: Note; image?: string }
    const n = data.note
    if (!n || typeof n.text !== 'string' || !ID.test(n.id)) return send(res, 400, { error: 'bad note' })
    const notes: Note[] = load()
    const at = notes.findIndex((x) => x.id === n.id)
    if (data.image) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(data.image)
      if (!m) return send(res, 400, { error: 'bad image' })
      mkdirSync(SHOTS, { recursive: true })
      writeFileSync(resolve(SHOTS, n.id + '.jpg'), Buffer.from(m[1], 'base64'))
      n.shot = 'shots/' + n.id + '.jpg'
    } else if (at >= 0) n.shot = notes[at].shot
    n.updated = new Date().toISOString()
    if (at >= 0) notes[at] = { ...notes[at], ...n }
    else notes.push(n)
    save(notes)
    send(res, 200, at >= 0 ? notes[at] : n)
  } catch (e) {
    send(res, 500, { error: String(e) })
  }
}

export function studioNotes(): Plugin {
  return {
    name: 'studio-notes',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
  }
}
