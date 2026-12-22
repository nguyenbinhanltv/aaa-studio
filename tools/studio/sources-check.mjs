// The project's sources manifest beyond hashes (docs/operations/data.md#public-sources): every file it declares under
// public/ has a recorded origin and right of use, and the URLs its pages ask for keep working. Reads only; never writes
// under public/ (a change there needs the user's approval each time). tools/studio/project-catalog.mjs runs it after
// checking each file's size and SHA-256 against catalog/assets.json.
//   rights  catalog/sources.json "rights": { "<public path>": { origin, license, record?, pipeline? } } for every path in
//           "public"; license is one of LICENSES below; "third-party" and "user-private" need a record (a file in the
//           repository that holds the terms); record and pipeline must exist. "unrecorded" passes, and is counted, so an
//           unclear owner stays visible without blocking anyone.
//   urls    catalog/sources.json "urls": the URLs the build serves, pinned. Each is "/" + a declared public path without
//           "public/", every declared path is pinned (so a rename or a removal is a deliberate edit of the pins), and every
//           "/assets/..." string in the project's page code (studio/, runtime/, content/) is a pinned URL or the folder of one.
//   local   catalog/sources.json "local": URL folders the dev server answers from the repository's own assets/ (local media
//           outside Git and outside every build, docs/operations/data.md), e.g. "/assets/studio-skills/". Page code may ask
//           for them; they may not overlap a pinned URL.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export const LICENSES = ['project-made', 'third-party', 'user-private', 'unrecorded']
const PAGE = ['studio', 'runtime', 'content']
const CODE = /\.(?:[cm]?[jt]sx?|html)$/

/** URL strings under /assets/ in the project's page code: [{ file, url }]. */
export function assetUrls(root, base) {
  const out = []
  const walk = (dir) => {
    if (!existsSync(join(root, dir))) return
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      const p = dir + '/' + e.name
      if (e.isDirectory()) walk(p)
      else if (CODE.test(e.name))
        for (const m of readFileSync(join(root, p), 'utf8').matchAll(/["'`](\/assets\/[^"'`$\s]*)/g)) out.push({ file: p, url: m[1] })
    }
  }
  for (const layer of PAGE) walk(base + '/' + layer)
  return out
}

/**
 * @param {{ root: string, base: string, config: { public: string[], rights?: Record<string, any>, urls?: string[], local?: string[] },
 *           urls?: { file: string, url: string }[] }} o   urls: the page code's /assets/ strings (assetUrls by default)
 * @returns {{ errors: string[], unrecorded: string[] }}
 */
export function checkSources({ root, base, config, urls = assetUrls(root, base) }) {
  const errors = []
  const bad = (m) => errors.push(m)
  const declared = new Set(config.public)
  const rights = config.rights ?? {}
  const unrecorded = []
  for (const p of config.public) {
    const r = rights[p]
    if (!r || typeof r !== 'object') { bad(`rights: ${p} has no entry`); continue }
    if (typeof r.origin !== 'string' || !r.origin.trim()) bad(`rights: ${p} has no origin`)
    if (!LICENSES.includes(r.license)) bad(`rights: ${p} license "${r.license}" is not one of ${LICENSES.join(', ')}`)
    if ((r.license === 'third-party' || r.license === 'user-private') && !r.record) bad(`rights: ${p} is ${r.license} and needs a record of its terms`)
    for (const k of ['record', 'pipeline']) if (r[k] !== undefined && (typeof r[k] !== 'string' || !existsSync(join(root, r[k])))) bad(`rights: ${p} ${k} ${r[k]} is not a file in the repository`)
    for (const k of Object.keys(r)) if (!['origin', 'license', 'record', 'pipeline'].includes(k)) bad(`rights: ${p} has an unknown field "${k}"`)
    if (r.license === 'unrecorded') unrecorded.push(p)
  }
  for (const p of Object.keys(rights)) if (!declared.has(p)) bad(`rights: ${p} is not a declared public source`)

  const pins = config.urls ?? []
  const pinned = new Set(pins)
  for (const u of pins) if (!declared.has('public' + u)) bad(`urls: ${u} is pinned but public${u} is no longer declared: the old URL would break`)
  for (const p of config.public) if (!pinned.has(p.slice('public'.length))) bad(`urls: ${p.slice('public'.length)} is served but not pinned in "urls"`)
  if (pinned.size !== pins.length) bad('urls: a URL is pinned twice')
  const local = config.local ?? []
  for (const l of local) {
    if (!/^\/assets\/[a-z0-9_.-]+\/$/i.test(l)) bad(`local: ${l} must be a folder such as /assets/<name>/`)
    else if (pins.some((u) => u.startsWith(l))) bad(`local: ${l} overlaps a pinned URL`)
  }
  for (const { file, url } of urls) {
    const ok = local.some((l) => url.startsWith(l)) || (url.endsWith('/') ? pins.some((u) => u.startsWith(url)) : pinned.has(url))
    if (!ok) bad(`urls: ${file} asks for ${url}, which no pinned URL serves`)
  }
  return { errors, unrecorded }
}
