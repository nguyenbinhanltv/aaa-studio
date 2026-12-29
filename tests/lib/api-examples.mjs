// The examples of the API's reference, sent as their pages print them (docs/reference/http-api/<group>.md, written by
// tools/studio/api-doc.mjs), and the script of its first page. Each group has a store of its own, brought to where its
// examples begin; tests/api-calls.mjs runs them.
//
// An id of something that was made is another each time. So an example's ids are learned: where the page says one, the answer
// has one of the same kind, and from then on the page's stands for it, always the same one. Everything else an example shows
// is what the answer holds: an answer may hold more, but nothing the page shows may be missing or different.
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

const LOCAL_API = 'http://127.0.0.1:47831', STUDIO = 'http://localhost:5173'
const KINDS = {
  id: /(?<![0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/,
  sha256: /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/,
  commit: /(?<![0-9a-f])[0-9a-f]{40}(?![0-9a-f])/,
  character: /\bc_[0-9a-z]{8}\b/,
  request: /\br_[0-9a-z]{10}\b/,
  motion: /\bm_[0-9a-f]{10}\b/,
  note: /\bn\d{8}-\d{6}-[a-z0-9]{3}\b/,
}
const TIME = /\b\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z(?=$|\W)/g
const PLACES = new RegExp(Object.entries(KINDS).map(([k, re]) => `(?<${k}>${re.source})`).join('|'), 'g')
const kindOf = (s) => Object.keys(KINDS).find((k) => new RegExp(`^(?:${KINDS[k].source})$`).test(s))

/** The requests of a page, by the name of their call. */
export function printed(page) {
  const out = {}
  for (const part of page.split(/^## /m).slice(1)) {
    const asked = part.match(/```http\n([\s\S]*?)\n```/)?.[1]
    if (!asked) continue
    const gap = asked.indexOf('\n\n')
    const [first, ...headers] = (gap < 0 ? asked : asked.slice(0, gap)).split('\n')
    const said = part.match(/```json\n([\s\S]*?)\n```/)?.[1]
    out[part.slice(0, part.indexOf('\n'))] = { method: first.split(' ')[0], url: first.split(' ')[1], headers, body: gap < 0 ? undefined : asked.slice(gap + 2), answer: said === undefined ? undefined : JSON.parse(said) }
  }
  return out
}

/** What a file measures is that of the file that was sent. */
const OF_A_FILE = /\.(?:bytes|freed|triangles|width|height)$/
/** What an example shows beside what was answered. `names` holds what the page's ids stand for so far. */
function beside(shown, real, names, at = '') {
  const wrong = (why) => [`${at || 'the answer'} ${why ?? `is ${JSON.stringify(real)?.slice(0, 160)}, and the page says ${JSON.stringify(shown)?.slice(0, 160)}`}`]
  if (typeof shown === 'string') {
    if (typeof real !== 'string') return wrong()
    let want = shown, is = real
    for (const [place, stands] of names.places) want = want.replaceAll(place, stands)
    // Only the named filesystem paths vary by platform. URLs, JSON and free text stay byte-exact.
    if (path.sep === '\\' && want !== shown && path.isAbsolute(want)) is = is.replaceAll('\\', '/')
    if (want.endsWith('…')) (want = want.slice(0, -1).trimEnd()), (is = is.slice(0, want.length))
    for (const s of [TIME, /\?v=\d+/g]) (want = want.replace(s, '<now>')), (is = is.replace(s, '<now>'))
    const mine = [...want.matchAll(PLACES)].map((m) => m[0]), theirs = [...is.matchAll(PLACES)].map((m) => m[0])
    if (want.replace(PLACES, '<id>') !== is.replace(PLACES, '<id>')) return wrong()
    return mine.flatMap((id, i) => (kindOf(id) !== kindOf(theirs[i]) ? wrong() : names.learn(id, theirs[i]) ? [] : wrong(`has ${theirs[i]} where the page says ${id}, which stood for ${names.of(id)}`)))
  }
  if (typeof shown === 'number' && OF_A_FILE.test(at)) return typeof real === 'number' ? [] : wrong()
  if (typeof shown === 'number') return shown === real || (shown > 1.6e12 && real > 1.6e12) ? [] : wrong()
  if (Array.isArray(shown)) {
    if (!Array.isArray(real) || (!shown.length && real.length)) return wrong()
    return shown.flatMap((x, i) => {
      const tried = real.map((y) => {
        const mine = names.copy()
        return { mine, errors: beside(x, y, mine, `${at}[${i}]`) }
      })
      const good = tried.find((t) => !t.errors.length)
      if (good) names.take(good.mine)
      return good ? [] : (tried[i] ?? tried[0])?.errors ?? wrong('is not there')
    })
  }
  if (shown && typeof shown === 'object') {
    if (!real || typeof real !== 'object' || Array.isArray(real)) return wrong()
    return Object.entries(shown).flatMap(([k, x]) => {
      const mine = Object.hasOwn(real, k) ? k : names.of(k)
      return Object.hasOwn(real, mine) ? beside(x, real[mine], names, `${at}.${k}`) : [`${at}.${k} is not in the answer`]
    })
  }
  return shown === real ? [] : wrong()
}
/** What the ids of the page stand for, and the folders it names. */
function namesOf(places) {
  let known = new Map()
  const names = {
    places,
    of: (id) => known.get(id) ?? id,
    learn(id, stands) {
      if (known.has(id)) return known.get(id) === stands
      if ([...known].some(([, v]) => v === stands)) return false
      return !!known.set(id, stands)
    },
    bind: (id, stands) => void known.set(id, stands),
    copy: () => Object.assign(namesOf(places), { places }).from(known),
    from: (all) => ((known = new Map(all)), names),
    take: (other) => void (known = new Map(other.all())),
    all: () => known,
    fill: (text) => [...places, ...known].reduce((s, [id, stands]) => s.replaceAll(id, stands), text),
  }
  return names
}

/** Run them all. `t` brings the servers and the sample files of tests/api-calls.mjs. Answers what ran and what is wrong. */
export async function examples(t) {
  const { NAMES, ROUTES, GROUPS, isBytes, project: P } = t
  const ran = new Set(), wrong = []
  const pageOf = (file) => fs.readFileSync(path.join(t.root, 'docs/reference', file), 'utf8').replaceAll('\r\n', '\n')

  /** A store of its own with the two servers before it. */
  async function world(id, steps) {
    const home = process.env.AAA_HOME
    for (const dir of [home, process.env.STUDIO_VFX_REF, process.env.STUDIO_QA_DIR]) fs.rmSync(dir, { recursive: true, force: true })
    const page = printed(pageOf(`http-api/${id}.md`))
    const api = await t.storeServer()
    process.env.AAA_PORT = String(api.http.address().port)
    const studio = await t.studioServer()
    const slashes = (s) => s.replaceAll('\\', '/')
    const names = namesOf([['<AAA_HOME>', slashes(home)], ['<this repository>', slashes(t.root)], [`${slashes(t.root)}/work/vfx-ref/`, slashes(process.env.STUDIO_VFX_REF) + '/'], ['work/vfx-ref/', slashes(process.env.STUDIO_VFX_REF) + '/'], [`work/${P}/qa`, slashes(path.relative(t.root, process.env.STUDIO_QA_DIR))]])
    const key = (who) => (who === 'create' ? fs.readFileSync(path.join(home, 'sessions/create.key'), 'utf8') : api.key(who, P))
    let n = 0
    const w = {
      ...t, api, studio: studio.origin, names, home, page, files: { ...t.files },
      folder: path.join(home, 'projects', P),
      /** A call that only sets the scene. It has to go well. */
      async go(who, method, rest, { body, raw, type, headers = {} } = {}) {
        const r = await fetch((rest.startsWith('/') ? studio.origin : `${api.origin}/studio-api/v1/projects/${P}/`) + rest, {
          method,
          headers: { ...(rest.startsWith('/') ? { 'X-Studio': '1' } : { Authorization: 'Bearer ' + key(who), 'Idempotency-Key': 'scene-' + ++n }), ...((body || raw) && { 'Content-Type': type ?? 'application/json' }), ...headers },
          body: body ? JSON.stringify(body) : raw,
        })
        const bytes = Buffer.from(await r.arrayBuffer())
        if (!r.ok) throw Error(`${id}: setting the scene, ${method} ${rest} answers ${r.status} ${bytes.toString().slice(0, 300)}`)
        return (r.headers.get('content-type') ?? '').startsWith('application/json') ? JSON.parse(bytes.toString()) : bytes
      },
      /** The example of a call, as the page prints it. `later`: how many revisions further the document is here. */
      async run(name, { later = 0 } = {}) {
        const { method, url, headers, body, answer } = page[name] ?? {}
        if (!method) throw Error(`docs/reference/http-api/${id}.md has no request for ${name}`)
        if (ran.has(name)) throw Error(`${name} runs twice`)
        ran.add(name)
        const row = ROUTES[name]
        const on = (v) => (later && v && typeof v === 'object' ? (Array.isArray(v) ? v.map(on) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'revision' ? x + later : on(x)]))) : v)
        const bytes = body?.startsWith('< ') ? w.files[body.slice(2)] : body && names.fill(later ? JSON.stringify(on(JSON.parse(body))) : body)
        if (body && bytes === undefined) throw Error(`${name}: the test has no file ${body.slice(2)}`)
        const line = new AbortController()
        const r = await fetch(names.fill(url).replace(LOCAL_API, api.origin).replace(STUDIO, studio.origin), {
          method,
          headers: Object.fromEntries(headers.map((h) => [h.slice(0, h.indexOf(': ')), h.slice(h.indexOf(': ') + 2).replace(/<(\w+)\.key>/, (_, who) => key(who))])),
          body: bytes,
          redirect: 'manual',
          signal: line.signal,
        })
        const type = (r.headers.get('content-type') ?? '').split(';')[0]
        const bad = (what) => void wrong.push(`${name}: ${what}`)
        if (type === 'text/event-stream') {
          let heard = ''
          for await (const part of r.body) if ((heard += Buffer.from(part)).includes('\n\n')) break
          line.abort()
          if (r.status !== 200 || !isBytes(row.answer) || row.answer.type !== type || !heard.includes('event: ')) bad(`answers ${r.status} ${heard.slice(0, 200)}`)
          return
        }
        const said = Buffer.from(await r.arrayBuffer())
        if (![row.status ?? 200, row.or].includes(r.status)) return bad(`answers ${r.status} ${said.toString().slice(0, 400)}`)
        if (isBytes(row.answer)) {
          if (!said.length || ![type, 'application/octet-stream'].includes(row.answer.type)) bad(`answers ${said.length} bytes of ${type}`)
          return said
        }
        const doc = JSON.parse(said.toString())
        const read = row.answer.safeParse(doc)
        if (!read.success) bad('the answer is not what the table says: ' + JSON.stringify(read.error.issues).slice(0, 400))
        for (const what of beside(on(answer), doc, names)) bad(what)
        return doc
      },
      async all(...list) {
        for (const name of list) await w.run(name)
      },
    }
    try {
      await steps(w)
    } finally {
      await studio.stop()
      delete process.env.AAA_PORT
      await api.stop()
    }
  }

  for (const [id, { name }] of Object.entries(GROUPS)) {
    for (const steps of [SCENES[id]].flat()) await world(id, steps).catch((e) => wrong.push(`${id}: ${e.stack.split('\n').slice(0, 3).join(' ')}`))
    for (const n of NAMES) if (ROUTES[n].group === name && !ran.has(n)) wrong.push(`${n}: its example does not run (tests/lib/api-examples.mjs)`)
  }

  // The script of the first page, in a project the user has not opened to agents, and in one that is.
  const script = pageOf('http-api.md').match(/```js\n([\s\S]*?)```/)?.[1]
  await world('projects', async (w) => {
    const file = path.join(t.tmp, 'first.mjs')
    fs.writeFileSync(file, script)
    const run = async () => (await promisify(execFile)(process.execPath, [file], { cwd: t.tmp, env: process.env })).stdout
    const closed = await run()
    if (!/^keeper Harbour keeper \d+ clips$/m.test(closed) || !/Only the user lets agents change/.test(closed)) wrong.push('the script of the first page, in a closed project, says ' + closed.slice(-300))
    await opened(w)
    const open = await run()
    if (!/change: 'note'/.test(open)) wrong.push('the script of the first page, in an open project, says ' + open.slice(-300))
  })
  return { ran, wrong }
}

// ---- Where the examples of each group begin ------------------------------------------------------------------------------
const opened = (w) => w.go('owner', 'POST', 'editor', { body: { action: 'agents', may: 'edit' } })
const STUDIO_SAVES = { 'X-Studio-By': 'Studio' }
/** Save the working document until it is at a revision. The last save has this state. */
async function saved(w, revision, { upload, ...state } = {}) {
  let doc = await w.go('owner', 'GET', 'editor')
  const save = async (change, more) => (doc = await w.go('owner', 'POST', 'editor', { headers: STUDIO_SAVES, body: { action: 'save', base: doc.revision, state: { ...doc.state, ...change }, ...more } }))
  if (upload) await save({}, { upload })
  while (doc.revision < revision - 1) await save({ note: `Pass ${doc.revision}` })
  if (doc.revision < revision) await save(state)
  return doc
}
const MODEL = 'local-7b3d9a52-0c1e-4f6a-8d24-5e9f1c7a3b60'
/** The document of the examples: a note, a name, a level and one saved model. */
const demo = async (w, revision) => {
  const { state } = w.page['document.save'] ? JSON.parse(w.page['document.save'].body) : { state: {} }
  const { models, ...rest } = state
  const doc = await saved(w, revision, { upload: { label: 'Sword', base64: w.files['model.glb'].toString('base64') }, ...rest })
  w.names.bind(MODEL, doc.state.models[0].id)
  return doc
}
/** Versions of the asset "sword"; the last is the one of the examples. */
async function sword(w, versions) {
  for (let rev = 1; rev <= versions; rev++)
    await w.go('owner', 'POST', 'assets/sword/versions', {
      headers: { 'If-Match': `"${rev - 1}"` },
      body: { base: rev - 1, source: 'Blender', scope: 'redistributable', proof: 'Made for this game', files: [{ name: 'sword.glb', base64: rev === 3 ? 'Z2xURgIAAAA=' : Buffer.from('sword ' + rev).toString('base64') }] },
    })
}
const KNIGHT = 'c_4k2m9x1a'
/** What the examples say of it from the start: its maker, and what of its picture has to stay. */
const described = async (w, id) => {
  await w.go('owner', 'PATCH', `avatars/${id}/info`, { body: { author: 'Maker' } })
  await w.go('owner', 'PATCH', `avatars/${id}/early`, { body: { features: 'Long hair' } })
}
/** A character of the workshop at a step, with the id of the examples. */
async function knight(w, step, how = () => {}) {
  const { id } = await w.go('owner', 'POST', 'avatars', { body: { name: 'Knight' } })
  w.names.bind(KNIGHT, id)
  await w.change(path.join(w.folder, 'avatars'), id, (p, files) => {
    how(p, files)
    p.app = { ...p.app, step }
  })
  await described(w, id)
  return id
}

const SCENES = {
  server: (w) => w.all('health', 'index', 'description', 'description.group', 'admin.page', 'admin.script', 'admin.style', 'online.open', 'online.answer'),
  async projects(w) {
    await saved(w, 8)
    await w.all('projects.create', 'capabilities', 'contents', 'history', 'sending.read', 'sending.begin', 'fetching.read', 'fetching.begin', 'registry', 'projects.list', 'projects.read')
  },
  async document(w) {
    await demo(w, 7)
    await w.all('document.read', 'document.events', 'document.saved', 'document.save', 'document.reset', 'document.restore', 'document.saves')
  },
  async changes(w) {
    await saved(w, 1)
    fs.mkdirSync(path.join(w.folder, 'inbox'), { recursive: true })
    fs.writeFileSync(path.join(w.folder, 'inbox/crate.glb'), Buffer.alloc(48213))
    const { levels, placedEffects, placedSounds, effects, note, motions: [{ item, id, name }], motion: { text } } = w.page['changes.read'].answer
    await opened(w)
    await saved(w, 11, { note, extensions: { 'cue-levels': { version: 1, data: levels }, 'vfx.placed': { version: 1, data: JSON.stringify(placedEffects) }, 'sfx.placed': { version: 1, data: JSON.stringify(placedSounds) }, 'vfx.effects': { version: 1, data: JSON.stringify(effects) }, 'motion.given': { version: 1, data: JSON.stringify({ [`${item} ${id}`]: { item, text, name, order: 1000 } }) } } })
    await w.all('changes.read', 'changes.make', 'agents.may', 'changes.undo', 'projects.add')
    await w.go('agent', 'POST', 'changes', { headers: { 'X-Studio-By': 'my-program' }, body: JSON.parse(w.page['changes.make'].body) })
    await w.run('agents.undo', { later: 2 })
  },
  async models(w) {
    const { state, revision } = await demo(w, 7)
    await finished(w)
    // The workshop answers before its write reaches the model index. Its versions route waits for that write.
    await w.go('read', 'GET', 'avatars/versions')
    await w.all('models.send', 'models.open', 'models.versions', 'models.characters', 'models.file', 'pictures.save', 'pictures.read')
    await w.go('owner', 'POST', 'editor', { body: { action: 'save', base: revision, state: { ...state, models: [] } } })
    await w.all('models.deleted', 'models.purge')
  },
  async catalogue(w) {
    await sword(w, 2)
    await w.all('assets.save', 'assets.list', 'assets.read', 'remarks.add', 'remarks.list', 'remarks.old.add', 'remarks.old.list')
  },
  async notes(w) {
    await opened(w)
    await w.all('notes.studio.save', 'notes.studio.list', 'notes.studio.picture', 'notes.list', 'notes.picture', 'notes.add', 'notes.answer')
  },
  async packages(w) {
    await sword(w, 3)
    await w.all('bundles.validate', 'bundles.prepare', 'reviews.read')
    const { bundle, preview } = await w.run('reviews.decide').then((r) => ({ bundle: r.bundle, preview: r.steps[1].preview }))
    await w.go('owner', 'POST', `reviews/${bundle}/decisions`, { body: { step: 'publish', decision: 'approved', preview } })
    await w.all('releases.publish', 'releases.read', 'releases.manifest', 'qa.add', 'releases.revoke')
  },
  jobs: [
    async (w) => {
      await sword(w, 3)
      await w.all('jobs.plan', 'jobs.submit', 'worker.claim', 'worker.report', 'jobs.read')
    },
    async (w) => {
      await sword(w, 3)
      const job = JSON.parse(w.page['jobs.submit'].body)
      await w.go('owner', 'POST', 'jobs', { body: job, headers: { 'Idempotency-Key': w.page['jobs.submit'].answer.request_key } }).then(({ id }) => w.names.bind(w.page['jobs.submit'].answer.id, id))
      await w.run('jobs.cancel')
    },
  ],
  characters: [
    async (w) => {
      const { id } = await w.run('characters.create')
      await w.change(path.join(w.folder, 'avatars'), id, (p) => void (p.app = { ...p.app, step: 'rig' }))
      await described(w, id)
      await w.all('characters.list', 'characters.read', 'characters.rename', 'characters.duplicate', 'characters.delete', 'characters.restore', 'characters.file')
      w.files['knight.charakit'] = await w.run('characters.kit')
      await w.all('characters.import', 'characters.picture')
    },
    async (w) => {
      const id = await finished(w)
      await w.all('finished.list', 'finished.vrm', 'finished.pick', 'characters.vrm')
      // What pipelines/avatar/lod.mjs leaves beside a finished character.
      const [{ versions }] = await w.go('read', 'GET', 'avatars/versions')
      const { characterFolder } = await w.from('apps/api/avatar/store/characters.mjs')
      const folder = path.join(characterFolder(id, path.join(w.folder, 'avatars')), 'work/lod', versions[0].hash)
      fs.mkdirSync(folder, { recursive: true })
      fs.writeFileSync(path.join(folder, 'report.json'), JSON.stringify({ source: versions[0].hash, levels: [0, 6, 15].map((distance) => ({ distance, triangles: 2 })) }))
      for (const level of [1, 2]) fs.writeFileSync(path.join(folder, `lod${level}.glb`), w.files['model.glb'])
      await w.run('finished.level')
    },
  ],
  making: [
    async (w) => {
      await knight(w, 'source')
      await w.all('wizard.read', 'wizard.change', 'wizard.upload', 'wizard.picture')
    },
    async (w) => {
      await knight(w, 'source')
      await w.all('steps.source', 'steps.save', 'steps.read', 'steps.overlay', 'steps.info', 'steps.gaze')
    },
    async (w) => {
      const id = await knight(w, 'images')
      await w.go('owner', 'PUT', `avatars/${id}/early/source`, { raw: w.files['front.png'], type: 'image/png' })
      await w.go('owner', 'PATCH', `avatars/${id}/early`, { body: { meshSource: 'file' } })
      await w.run('steps.model')
      await w.go('owner', 'PUT', `avatars/${id}/early/model/body`, { raw: w.files['head.fbx'], type: 'application/octet-stream', headers: { 'X-Filename': 'body.fbx' } })
      await w.all('steps.models', 'steps.remake')
    },
    async (w) => {
      const id = await knight(w, 'source')
      await w.finish(path.join(w.folder, 'avatars'), id)
      await w.go('owner', 'PATCH', `avatars/${id}/info`, { body: JSON.parse(JSON.stringify(w.page['steps.info'].answer.info)) })
      await w.all('steps.review', 'steps.finish')
    },
    async (w) => {
      const id = await knight(w, 'images')
      await w.go('owner', 'PUT', `avatars/${id}/early/source`, { raw: w.files['front.png'], type: 'image/png' })
      await w.go('owner', 'PATCH', `avatars/${id}/early`, { body: { features: 'Long hair' } })
      const { request } = await w.go('owner', 'POST', 'avatars/requests', { body: { characterId: id, kind: 'models' } })
      w.names.bind(w.page['steps.before'].answer.job.id, request.id)
      await w.go('agent', 'POST', `avatars/requests/${request.id}/begin`, { body: {} })
      await w.change(path.join(w.folder, 'avatars'), id, w.sample.models)
      await w.go('agent', 'POST', `avatars/requests/${request.id}/complete`, { body: {} })
      await w.all('steps.before', 'steps.back')
    },
  ],
  requests: [
    async (w) => {
      const id = await knight(w, 'images')
      await w.all('requests.create', 'requests.attach', 'requests.current', 'requests.begin', 'requests.progress')
      await w.change(path.join(w.folder, 'avatars'), id, w.sample.models)
      await w.run('requests.complete')
    },
    ...['fail', 'cancel', 'close'].map((end) => async (w) => {
      const id = await knight(w, 'images')
      const { request } = await w.go('owner', 'POST', 'avatars/requests', { body: { characterId: id, kind: 'models' } })
      w.names.bind(w.page['requests.create'].answer.request.id, request.id)
      await w.go('agent', 'POST', `avatars/requests/${request.id}/begin`, { body: {} })
      if (end === 'close') await silent(w, request.id)
      await w.run('requests.' + end)
      if (end === 'fail') await w.run('requests.dismiss')
    }),
  ],
  workshop: (w) => w.all('motions.add', 'motions.list', 'motions.file', 'motions.change', 'motions.delete', 'motions.restore', 'settings.save', 'settings.read', 'settings.open', 'workshop.app'),
  async effects(w) {
    await w.all('effects.create', 'effects.list', 'effects.read', 'effects.text', 'effects.still', 'effects.file', 'effects.job.read')
    fs.writeFileSync(path.join(process.env.STUDIO_VFX_REF, 'knight/slash/trace.json'), JSON.stringify({ toleranceMs: 20, events: [{ ms: 0, cast: 'one', type: 'start' }, { ms: 400, cast: 'one', type: 'end' }] }))
    await w.run('effects.job.start')
    for (let i = 0; ; i++) {
      const { state, log = [] } = await w.go('', 'GET', `/__studio/projects/${w.project}/vfx/job`)
      if (state === 'done') break
      if (state === 'failed' || i > 100) throw Error(`the script of the example is ${state}: ${log.join('\n')}`)
      await new Promise((ok) => setTimeout(ok, 100))
    }
  },
  checks: (w) => w.all('budgets', 'pictures.ready', 'pictures.keep'),
  async windows(w) {
    // The page of a window: it opens itself to agents, hears a call and answers it.
    const line = new AbortController()
    const at = w.page['windows.line'].url
    const page = await fetch(at.replace(STUDIO, w.studio), { headers: { 'X-Studio': '1' }, signal: line.signal })
    const heard = page.body.pipeThrough(new TextDecoderStream())[Symbol.asyncIterator]()
    let text = ''
    const until = async (event) => {
      for (let m; ; text += (await heard.next()).value) if ((m = text.match(new RegExp(`event: ${event}\\ndata: (.*)\\n\\n`)))) return (text = text.replace(m[0], '')), JSON.parse(m[1])
    }
    await until('window')
    await w.run('windows.list')
    const asked = w.run('windows.call')
    const { call } = await until('call')
    await w.go('', 'POST', '/__studio/windows/answer', { body: { call, answer: w.page['windows.call'].answer.answer } })
    await asked
    const second = w.go('', 'POST', '/__studio/windows/call', { body: { does: 'state' } })
    w.names.bind(JSON.parse(w.page['windows.answer'].body).call, (await until('call')).call)
    await w.run('windows.answer')
    await second
    line.abort()
    await w.run('windows.line')
  },
}
/** The knight as a finished character, with one version. */
async function finished(w) {
  const id = await knight(w, 'source')
  await w.finish(path.join(w.folder, 'avatars'), id)
  await w.go('owner', 'PATCH', `avatars/${id}/info`, { body: { name: 'Knight', author: 'Maker', version: '1.0', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' } })
  for (const step of ['review', 'finish']) await w.go('owner', 'POST', `avatars/${id}/${step}`, { body: {} })
  return id
}
/** The agent of a request was last heard of an hour ago. */
async function silent(w, request) {
  const root = path.join(w.folder, 'avatars')
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
    const file = path.join(entry.parentPath, entry.name)
    if (!entry.isFile() || !entry.name.endsWith('.json') || !fs.readFileSync(file, 'utf8').includes(request)) continue
    const old = new Date(Date.now() - 3600e3).toISOString()
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/"(seenAt|updatedAt)":\s*"[^"]*"/g, `"$1":"${old}"`))
  }
}
