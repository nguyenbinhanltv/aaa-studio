// How a project of this computer goes to the user's account online (sending.ts, door.ts), with a stand-in for the site: it
// keeps states as the real one does, and can refuse, be slow and break off. The real one is in tests/hosted-sending.mjs.
import '../../../tests/lib/tmp.mjs'
import { existsSync, mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage } from 'node:http'
import { createServer as createTcp, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { register } from '../catalog.ts'
import { keyPath } from '../client.ts'
import { fingerprint, hash, objectOf } from '../db.ts'
import { filesOf, readContents, sinceOf, type Contents } from '../delivery.ts'
import { Door, LineBroke } from '../door.ts'
import { editor } from '../editor.ts'
import { refusalOf, type Code } from '../faults.ts'
import { atomic, LocalStore } from '../local.ts'
import { accountOf, forget, remember, setSite, siteOf } from '../online.ts'
import { insertProject } from '../projects.ts'
import { STORE } from '../routes/index.ts'
import { notesStore, type Note } from '../notes.ts'
import { besideIn } from '../packing.ts'
import { Sending } from '../sending.ts'
import { start } from '../server.ts'
import { takeModel } from '../uploads.ts'

const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [studio, { shelfOf }, characters, early, sample] = await Promise.all(
  ['apps/api/avatar/studio.mjs', 'apps/api/avatar/store/folders.mjs', 'apps/api/avatar/store/characters.mjs', 'pipelines/avatar/early-store.mjs', 'tests/lib/avatar-sample.mjs'].map(load),
)
const AN = { id: 'an', name: 'An', email: 'a…@example.com' }, BINH = { id: 'binh', name: 'Bình', email: 'b…@example.com' }
const BROWSER = { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', 'sec-fetch-site': 'cross-site' }
/** Of the loop, short enough for a test. */
const CLOCK = { begin: 3000, prove: 10, soon: 10, patient: 100, later: 15, watch: 15, pause: 5, longest: 20, quiet: 1500, answer: 1500, least: 10 }
const glb = (name: string, fill = 0) => {
  const text = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ name }] })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20), chunk = Buffer.alloc(fill && 8)
  if (fill) [fill, 0x004e4942].forEach((v, i) => chunk.writeUInt32LE(v, i * 4))
  ;[0x46546c67, 2, 20 + json.length + chunk.length + fill, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json, chunk, Buffer.alloc(fill, 7)])
}

interface Row {
  id: string
  state: 'open' | 'listed' | 'agreed' | 'done' | 'ended'
  account: typeof AN
  secret: string
  until: string
  computer: string | null
  list: Contents | null
  /** The delivery that the computer names as its last one. */
  last?: string
  files: Set<string>
  made: number
  /** The project there that it goes into. */
  into?: string
}
type Call = { what: 'how' | 'list' | 'file' | 'finish'; id: string; hash?: string; bytes: number }
/** A refusal in place of an answer, a connection that breaks, or an answer of something that is not the door. */
type Instead = { status: number; code: string; message?: string; after?: number } | 'cut' | 'lost' | 'page' | undefined

class Site {
  rows = new Map<string, Row>()
  calls: Call[] = []
  /** What goes wrong with a call; asked before anything of it is read. */
  wrong: (c: Call) => Instead | Promise<Instead> = () => undefined
  /** While a file comes: true breaks it off. */
  during: (bytes: number, c: Call, req: IncomingMessage) => boolean | Promise<boolean> = () => false
  /** An older site does not know who came from which computer. */
  older = false
  /** At the next end it has something new to ask. */
  asks = false
  /** By how much its clock is ahead of this computer's. */
  ahead = 0
  http = createServer(async (req, res) => {
    const [, id, file, finish] = /^\/api\/v1\/deliveries\/([\w-]{36})(?:\/files\/(\w{64})|\/(finish))?$/.exec(req.url ?? '') ?? []
    const c: Call = { what: file ? 'file' : finish ? 'finish' : req.method === 'POST' ? 'list' : 'how', id, hash: file, bytes: 0 }
    const say = (status: number, doc: unknown, more = {}) => void res.writeHead(status, { 'Content-Type': 'application/json', ...(this.ahead && { Date: new Date(Date.now() + this.ahead).toUTCString() }), ...more }).end(JSON.stringify(doc))
    const no = (status: number, code: string, message = code, after?: number) => say(status, { code, message, hint: 'So it is.', retryable: false }, after ? { 'Retry-After': after } : {})
    this.calls.push(c)
    assert.ok(!req.headers['transfer-encoding'] && (req.method === 'GET' || req.headers['content-length']), 'how long it is was not said')
    assert.ok(!req.url!.includes('aaat_'), 'the ticket stood in an address')
    const d = this.rows.get(id)
    if (!d || req.headers.authorization !== 'Bearer ' + d.secret) return no(401, 'TICKET_REFUSED')
    const bad = await this.wrong(c)
    if (bad === 'cut') return void req.socket.destroy()
    if (bad === 'page') return void res.writeHead(502, { 'Content-Type': 'text/html' }).end('<h1>Bad gateway</h1>')
    if (typeof bad === 'object') return no(bad.status, bad.code, bad.message, bad.after)
    const parts: Buffer[] = [], sum = createHash('sha256')
    try {
      for await (const part of req) {
        c.bytes += part.length
        sum.update(part)
        if (c.what !== 'file' || d.list!.document.hash === file) parts.push(part)
        if (file && (await this.during(c.bytes, c, req))) return void req.socket.destroy()
      }
    } catch {
      return // it was broken off there
    }
    if (d.state === 'ended' && c.what !== 'how') return no(409, 'DELIVERY_OVER')
    if (c.what === 'list') {
      const list = readContents(JSON.parse(Buffer.concat(parts).toString()))
      if (d.state === 'agreed' && fingerprint(list) !== fingerprint(d.list)) return no(409, 'DELIVERY_AGREED')
      if (d.state !== 'agreed') Object.assign(d, { list, state: 'listed', last: req.headers['studio-last'] })
    }
    if (file) {
      if (d.state !== 'agreed' && !(d.into && d.state === 'listed' && file === d.list!.document.hash)) return no(409, 'DELIVERY_WAITS')
      const on = filesOf(d.list!).get(file)
      if (!on) return no(404, 'DELIVERY_UNLISTED')
      if (on.bytes !== c.bytes || sum.digest('hex') !== file) return no(422, 'DELIVERY_FILE')
      d.files.add(file)
    }
    if (finish && d.state !== 'done') {
      if (d.state !== 'agreed') return no(409, 'DELIVERY_WAITS')
      if (this.missing(d).length) return no(409, 'DELIVERY_FILES')
      if (this.asks) Object.assign(d, { state: 'listed' }) // both sides changed something since the yes
      else Object.assign(d, { state: 'done', made: d.made + 1 })
      this.asks = false
    }
    if (bad === 'lost') return void req.socket.destroy() // done, and nobody hears of it
    say(200, this.told(d))
  })
  missing = (d: Row) => [...filesOf(d.list!).keys()].filter((h) => !d.files.has(h))
  told = (d: Row) => ({
    delivery: d.id, state: d.state, name: 'Forest', until: d.until, page: this.at + '/arriving/' + d.id, account: d.account,
    ...(!this.older && { computer: d.computer, listed: d.list && fingerprint(d.list) }),
    ...(d.into && { into: d.into }),
    ...(d.state === 'agreed' && { missing: this.missing(d) }),
    ...(d.state === 'listed' && d.into && { missing: this.missing(d).filter((h) => h === d.list!.document.hash) }),
    ...(d.state === 'done' && { project: d.into ?? 'local-there', revision: 1, open: this.at + '/studio?project=local-there' }),
    later: 'something a newer site tells',
  })
  get at() {
    return `http://127.0.0.1:${(this.http.address() as AddressInfo).port}`
  }
  /** What receive_project does there. */
  deliver(account = AN, more: Partial<Row> = {}) {
    const row: Row = { id: randomUUID(), state: 'open', account, secret: 'aaat_' + randomBytes(32).toString('base64url'), until: new Date(Date.now() + 3600_000).toISOString(), computer: null, list: null, files: new Set(), made: 0, ...more }
    this.rows.set(row.id, row)
    return { row, ticket: `${row.id}.${row.secret}` }
  }
  /** The person's browser comes to the page, signed in to the account of the delivery. */
  arrive(to: string | undefined) {
    const url = new URL(to!), row = this.rows.get(url.pathname.split('/').at(-1)!)!
    assert.equal(url.origin + url.pathname, this.at + '/arriving/' + row.id)
    row.computer = hash(url.searchParams.get('computer')!)
  }
  count = (what: Call['what'], hash?: string) => this.calls.filter((c) => c.what === what && (!hash || c.hash === hash)).length
}

const until = async (what: string, is: () => unknown) => {
  for (const end = Date.now() + 8000; ; await new Promise((r) => setTimeout(r, 5))) {
    const now = await is()
    if (now) return now
    assert.ok(Date.now() < end, what)
  }
}
// Windows exposes the read-only bit but not distinct Unix owner/group modes. Use the native projection
// of an explicit 0600 control file there. On Unix the expected mode is exact.
function privateMode(path: string) {
  let wanted = 0o600
  if (process.platform === 'win32') {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-mode-'))
    const control = join(tmp.path, 'private')
    writeFileSync(control, '', { mode: 0o600 })
    wanted = statSync(control).mode & 0o777
  }
  const actual = statSync(path)
  assert.ok(actual.isFile())
  assert.equal(actual.mode & 0o777, wanted)
}
const said: string[] = [], error = console.error
console.error = (...a) => void said.push(a.map((x) => (x instanceof Error ? x.stack + JSON.stringify(x) : String(x))).join(' '))
afterEach(() => {
  const now = said.splice(0)
  assert.ok(!now.some((line) => line.includes('aaat_')), 'the ticket is in a log')
  if (now.length) error(now.join('\n'))
  assert.deepEqual(now, [], 'something went wrong that no table knows')
})
/** Every file below the store that holds a ticket. */
const tickets = (root: string) => readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && statSync(join(f.parentPath, f.name)).size < 1e6 && readFileSync(join(f.parentPath, f.name)).includes('aaat_')).map((f) => f.name)

interface Set_ {
  s: LocalStore
  p: string
  site: Site
  root: string
  /** The one that runs now. */
  it: () => Sending
  /** The API ends, and starts again. */
  anew: () => Promise<Sending>
  save: (note: string, models?: [string, Buffer][]) => Promise<any>
  is: (state: string) => Promise<any>
}
async function on(work: (t: Set_) => Promise<void>, clock: object = {}) {
  using dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-sending-'))
  const s = await LocalStore.open(dir.path), site = new Site()
  await new Promise<void>((ok) => site.http.listen(0, '127.0.0.1', ok))
  const make = () => new Sending(s, { port: () => 4711, clock: { ...CLOCK, ...clock } })
  let it = make()
  try {
    setSite(dir.path, site.at)
    const { id: p } = await insertProject(s, { name: 'Forest' }), contract = await register(s, p)
    const save = async (note: string, models: [string, Buffer][] = []) => {
      let now: any = await editor(s, contract, undefined, p)
      const one = async (more = {}) => (now = await editor(s, contract, { action: 'save', base: now.revision, state: { ...now.state, note }, ...more }, p))
      for (const [label, bytes] of models) await one({ upload: { label, hash: (await takeModel(s.files, p, (async function* () { yield bytes })(), String(bytes.length))).hash } })
      if (!models.length) await one()
      return now
    }
    await save('Tall trees', [['Crate', glb('crate')], ['Tree', glb('tree', 3000)]])
    await work({
      s, p, site, root: dir.path, save,
      it: () => it,
      anew: async () => {
        await it.close()
        it = make()
        it.resume()
        return it
      },
      is: async (state) => {
        let now: any
        await until(`it is ${JSON.stringify(now)}, not ${state}`, async () => (now = await it.read(p)).state === state)
        return now
      },
    })
  } finally {
    await it.close()
    site.http.closeAllConnections()
    await new Promise((ok) => site.http.close(ok))
    await s.close()
  }
}
const refused = (work: Promise<unknown>, code: string) => assert.rejects(work, (e: Error) => e.message === code || assert.fail(`${e.message}, not ${code}`))

/** The workshop and the notes of the project. */
function room({ p, root }: Set_) {
  const shelf = shelfOf(studio.avatarRoot(p, root)), notes = notesStore(p, false, root)
  const make = async (name: string) => {
    const id: string = await characters.createCharacter(shelf, { name })
    await early.updateCharacter(shelf.character(id), sample.models)
    return id
  }
  const write = (text = 'Too high') => {
    const at = new Date().toISOString()
    return notes.change((all) => void all.push({ id: 'n20261224-080000-aaa', created: at, updated: at, status: 'new', text, item: 'crane', itemName: 'Crane' } as Note))
  }
  return { shelf, notes, make, write }
}

test('looking sends nothing and asks nobody', () =>
  on(async ({ s, p, site, it, save }) => {
    const now = await it().read(p)
    assert.deepEqual([now.state, now.name, now.revision, now.models.map((m) => [m.name, m.onlyHere]), now.link, now.account, now.why], ['look', 'Forest', 2, [['Crate', true], ['Tree', true]], undefined, undefined, undefined])
    const less = await it().begin(p, { without: [now.models[0].id] })
    assert.deepEqual([less.state, less.models.map((m) => m.name), less.bytes < now.bytes], ['look', ['Tree'], true])
    assert.ok(STORE['sending.read'].answer.safeParse(now).success)
    await refused(it().begin(p, { ticket: 'aaat_' + 'k'.repeat(43) }), 'SITE_OLDER')
    await refused(it().begin(p, { ticket: 'aaat_x' }), 'SEND_TICKET')
    const { id: empty } = await insertProject(s, { name: 'Empty' }), { ticket } = site.deliver()
    await refused(it().begin(empty, { ticket }), 'SEND_UNSAVED')
    await refused(it().read(empty), 'SEND_UNSAVED')
    await refused(it().begin(empty, { notes: true }), 'SEND_UNSAVED')
    await register(s, 'harbour')
    await refused(it().read('harbour'), 'SEND_UNSAVED')
    await save('Again')
    assert.deepEqual([site.calls, it().now()], [[], undefined])
  }))

test('from the ticket to the project: a visit proves the account, then the list, the yes, the files, and nothing twice', () =>
  on(async ({ s, p, site, root, it, is, save }) => {
    const { row, ticket } = site.deliver(), first = await it().begin(p, { ticket })
    assert.deepEqual([first.state, first.account, site.calls.map((c) => c.what), tickets(root), it().now()], ['account', undefined, ['how'], [], p])
    assert.match(first.link!, /^http:\/\/127\.0\.0\.1:4711\/online\/[\w-]{22}$/)
    assert.equal((await it().begin(p, { ticket })).link, first.link, 'the link that the user has is not good any more')
    const link = first.link!.split('/').at(-1)!
    // Nobody but a browser gets a word, and only for the link.
    for (const [l, h] of [[link, {}], [link, { accept: 'text/html,application/xhtml+xml' }], [link, { 'sec-fetch-dest': 'document', accept: 'text/html' }], [link, { 'sec-fetch-mode': 'cors', 'sec-fetch-dest': 'empty', accept: 'text/html' }], [link, { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'iframe' }], ['x', BROWSER], ['', BROWSER]] as const) assert.equal(it().visit(l, h), undefined)
    const to = it().visit(link, BROWSER)!
    assert.notEqual(it().visit(link, BROWSER), to, 'two visits have one word')
    row.computer = 'f'.repeat(64) // somebody else's word
    const asked = site.count('how')
    await until('the door is not asked for the word', () => site.count('how') > asked + 3)
    assert.deepEqual([(await it().read(p)).state, site.count('list')], ['account', 0])
    site.arrive(to)
    const listed = await is('listed')
    assert.deepEqual([listed.link, listed.account, listed.until, tickets(root), accountOf(root)], [`${site.at}/arriving/${row.id}`, { name: 'An', email: AN.email }, row.until, ['sending.json'], undefined])
    privateMode(join(root, 'sessions/sending.json'))
    assert.equal(it().visit(link, BROWSER), listed.link, 'the link leads nowhere after the first visit')
    await save('Later') // what is saved now does not go
    row.state = 'agreed'
    const done = await is('done')
    assert.deepEqual([done.link, done.revision, done.account, it().now(), tickets(root)], [`${site.at}/studio?project=local-there`, 2, { name: 'An', email: AN.email }, undefined, []])
    assert.deepEqual(accountOf(root), AN)
    assert.deepEqual([row.made, ...filesOf(row.list!).keys()].slice(1).map((h) => site.count('file', h as string)), [1, 1, 1])
    assert.deepEqual(site.calls.filter((c) => c.what === 'file').map((c) => c.hash), [row.list!.document.hash, hash(glb('crate')), hash(glb('tree', 3000))], 'the document first, then the smallest')
    const [entry, ...more] = await s.all("select * from audit_events where project=? and event='sent'", p)
    assert.deepEqual([more, entry.subject, JSON.parse(entry.detail)], [[], row.id, { site: site.at, account: 'an', revision: 2, there: { project: 'local-there', revision: 1 }, document: row.list!.document.hash, models: sinceOf(row.list!, undefined).models, without: [], listed: fingerprint(row.list), characters: false, notes: false, beside: besideIn({}) }])
    assert.ok(STORE['sending.begin'].answer.safeParse(done).success)
    // The same ticket again: what became of it. In another project it is used up.
    assert.deepEqual(await it().begin(p, { ticket }), done)
    const { id: other } = await insertProject(s, { name: 'Other' })
    await editor(s, await register(s, other), { action: 'save', base: 0, state: { note: 'x', removed: [], labels: {}, view: '', models: [], extensions: {} } }, other)
    await refused(it().begin(other, { ticket }), 'TICKET_USED')
    // From now on no first link is needed.
    const next = site.deliver()
    assert.deepEqual([(await it().begin(p, { ticket: next.ticket })).state, next.row.state], ['listed', 'listed'])
  }))

test('a word is good for its time only', () =>
  on(async ({ p, site, it }) => {
    const { ticket } = site.deliver(), link = (await it().begin(p, { ticket })).link!.split('/').at(-1)!, to = it().visit(link, BROWSER)
    await new Promise((r) => setTimeout(r, 80))
    site.arrive(to)
    const asked = site.count('how')
    await new Promise((r) => setTimeout(r, 80))
    assert.deepEqual([(await it().read(p)).state, site.count('how'), site.count('list')], ['account', asked, 0], 'it was still asked for')
    site.arrive(it().visit(link, BROWSER))
    await until('a new visit does not count', () => site.count('list'))
  }, { word: 60 }))

test('a ticket of somebody else gets one question and no list', () =>
  on(async ({ p, site, root, it }) => {
    remember(root, AN)
    const list = readContents({ format: 1, studio: '2.0.0', name: 'Theirs', document: { hash: 'a'.repeat(64), bytes: 3 }, models: [] })
    for (const state of ['listed', 'agreed', 'done', 'ended'] as const) await refused(it().begin(p, { ticket: site.deliver(BINH, { state, list }).ticket }), 'TICKET_USED')
    await refused(it().begin(p, { ticket: site.deliver(AN, { state: 'agreed', list }).ticket }), 'TICKET_USED')
    // Another account than the one that is known: there is not even a link that could be opened.
    const { row, ticket } = site.deliver(BINH), asked = site.calls.length
    await refused(it().begin(p, { ticket }), 'SEND_ACCOUNT')
    assert.deepEqual([site.calls.slice(asked).map((c) => c.what), (await it().read(p)).state, it().now(), row.list, accountOf(root), tickets(root)], [['how'], 'look', undefined, null, AN, []])
    // With no account known: its owner is at the page, without a word of this computer, and that proves nothing.
    forget(root)
    const open = await it().begin(p, { ticket })
    assert.deepEqual([open.state, open.account, JSON.stringify(open).includes('Bình')], ['account', undefined, false])
    row.computer = hash('guessed')
    it().visit(open.link!.split('/').at(-1)!, BROWSER)
    await new Promise((r) => setTimeout(r, 60))
    assert.deepEqual([site.count('list'), site.count('file'), row.list, accountOf(root), tickets(root)], [0, 0, null, undefined, []])
    // One that comes to nothing says so. This one has no page that the user could open.
    const { row: taken, ticket: used } = site.deliver(BINH)
    it().visit((await it().begin(p, { ticket: used })).link!.split('/').at(-1)!, BROWSER)
    Object.assign(taken, { list, state: 'listed' })
    await until('it still waits', async () => (await it().read(p)).state === 'ended')
    const over = await it().read(p)
    assert.deepEqual([over.link, /used already/.test(over.why!), /Press No/.test(over.why!)], [undefined, true, false])
    it().visit((await it().begin(p, { ticket })).link!.split('/').at(-1)!, BROWSER)
    row.state = 'ended'
    await until('it still waits', async () => (await it().read(p)).state === 'ended')
    await refused(it().begin(p, { ticket: ticket.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')) }), 'TICKET_REFUSED')
  }))

test('another list in the place of ours is not believed, before the yes and after it', () =>
  on(async ({ p, site, root, it, is }) => {
    const other = readContents({ format: 1, studio: '2.0.0', name: 'Theirs', document: { hash: 'a'.repeat(64), bytes: 3 }, models: [] })
    const prove = async () => {
      const { row, ticket } = site.deliver()
      site.arrive(it().visit((await it().begin(p, { ticket })).link!.split('/').at(-1)!, BROWSER))
      await is('listed')
      return row
    }
    const one = await prove()
    one.list = other
    assert.match((await is('stopped')).why, /somebody else has the ticket/)
    one.state = 'ended'
    const two = await prove()
    Object.assign(two, { list: other, state: 'agreed' })
    assert.match((await is('stopped')).why, /yes was to another list/)
    assert.deepEqual([site.count('file'), accountOf(root)], [0, undefined], 'a file went, or the account was believed')
    two.state = 'done'
    assert.equal((await it().begin(p, {})).state === 'done', false)
  }))

const sent = async ({ p, site, root, it }: Set_, agree = true) => {
  remember(root, AN)
  const { row, ticket } = site.deliver(), now = await it().begin(p, { ticket })
  assert.equal(now.state, 'listed', JSON.stringify(now))
  if (agree) row.state = 'agreed'
  return { row, ticket }
}
/** Goes wrong the first times it is that call. */
const first = (what: Call['what'], times: number, instead: Instead) => (c: Call) => (c.what === what && times-- > 0 ? instead : undefined)

test('what the door refuses, and what is done then', async (t) => {
  const goesOn: [string, Site['wrong']][] = [
    ['no line', first('file', 4, 'cut')], ['a page of something on the way', first('list', 2, 'page')], ['5xx', first('finish', 3, { status: 503, code: 'NOT_KNOWN_HERE' })],
    ['BUSY for long', first('file', 14, { status: 409, code: 'BUSY' })], ['no room there for a while', first('file', 14, { status: 507, code: 'DISK_FULL' })], ['TOO_FAST', first('how', 1, { status: 429, code: 'TOO_FAST', after: 0.03 })],
    ['a lost answer to a file', first('file', 1, 'lost')], ['a lost answer to finish', first('finish', 1, 'lost')], ['a lost answer to the list', first('list', 1, 'lost')],
    ['DELIVERY_FILES', first('finish', 2, { status: 409, code: 'DELIVERY_FILES' })], ['DELIVERY_FILE, once', first('file', 1, { status: 422, code: 'DELIVERY_FILE' })],
  ]
  for (const [name, wrong] of goesOn)
    await t.test(name, () =>
      on(async (at) => {
        remember(at.root, AN)
        const { row, ticket } = at.site.deliver()
        let asked = 0
        at.site.wrong = (c) => (c.what === 'how' && !asked++ ? undefined : wrong(c)) // the first question is the call's own
        await at.it().begin(at.p, { ticket })
        await at.is('listed')
        row.state = 'agreed'
        await at.is('done')
        assert.deepEqual([row.made, tickets(at.root), (await at.s.all("select 1 from audit_events where event='sent'")).length], [1, [], 1])
      }))
  const ends: [Code, Call['what'], number][] = [['TICKET_REFUSED', 'how', 401], ['DELIVERY_OVER', 'file', 409], ['DELIVERY_NEWER', 'finish', 422], ['DELIVERY_MISMATCH', 'finish', 422], ['INVALID_GLB', 'file', 422], ['RIGHTS_FORBIDDEN', 'file', 422]]
  for (const [code, what, status] of ends)
    await t.test(code, () =>
      on(async (at) => {
        await sent(at)
        at.site.wrong = (c) => (c.what === what ? { status, code, message: 'Run this command.' } : undefined)
        const now = await at.is('ended')
        const { message, hint } = refusalOf(code) // never the site's own words
        assert.deepEqual([now.why, now.link, tickets(at.root), at.it().now()], [`${message} ${hint}`, undefined, [], undefined])
      }))
  const stops: [string, Call['what'], Instead, RegExp][] = [
    ['a code nobody knows here', 'file', { status: 418, code: 'NEW_THING', message: 'Run this command.' }, /^The Studio online refused it \(NEW_THING\), for a reason this older Studio does not know\.$/],
    ['a full account', 'file', { status: 409, code: 'PLAN_STORAGE', message: 'No room.' }, /^The storage of this account is full\./],
    ['DELIVERY_FILES again and again', 'finish', { status: 409, code: 'DELIVERY_FILES' }, new RegExp('^' + refusalOf('DELIVERY_FILES').message)],
    ['DELIVERY_FILE of a good file', 'file', { status: 422, code: 'DELIVERY_FILE' }, new RegExp('^' + refusalOf('DELIVERY_FILE').message)],
  ]
  for (const [name, what, instead, why] of stops)
    await t.test(name + ' stops it, and the next call goes on', () =>
      on(async (at) => {
        const { row } = await sent(at)
        at.site.wrong = (c) => (c.what === what ? instead : undefined)
        const now = await at.is('stopped'), asked = at.site.calls.length
        assert.match(now.why, why)
        assert.deepEqual([now.link, at.it().now()], [`${at.site.at}/arriving/${row.id}`, undefined])
        await new Promise((r) => setTimeout(r, 60))
        assert.equal(at.site.calls.length, asked, 'it asks on although it stopped')
        at.site.wrong = () => undefined
        await at.it().begin(at.p, {})
        await at.is('done')
        assert.equal(row.made, 1)
      }))
})

test('it waits as long as the door asks', () =>
  on(async (at) => {
    const { row } = await sent(at, false)
    let from = 0
    at.site.wrong = (c) => (c.what === 'how' && !from ? ((from = Date.now()), { status: 429, code: 'TOO_FAST', after: 1 }) : undefined)
    await until('it does not ask', () => from)
    const asked = at.site.calls.length
    row.state = 'agreed'
    await until('it does not go on', () => at.site.calls.length > asked)
    assert.ok(Date.now() - from >= 950, `after ${Date.now() - from} ms`)
    await at.is('done')
  }))

test('a large model: cut once it comes whole, cut ten times it stops, and it is never in memory whole', () =>
  on(async (at) => {
    const big = glb('big', 80 * 1024 ** 2), h = hash(big), size = big.length
    await at.save('Big', [['Big', big]])
    const { row } = await sent(at)
    const before = process.memoryUsage().arrayBuffers
    let most = 0, cuts = 1, late = 0
    at.site.during = (bytes, c) => {
      most = Math.max(most, process.memoryUsage().arrayBuffers - before)
      if (c.hash === h && bytes > size / 2 && cuts > 0) return cuts--, true
      return false
    }
    at.site.wrong = (c) => (c.what === 'finish' && late++ < 2 ? 'page' : undefined)
    const now = await at.is('done')
    assert.deepEqual([row.made, at.site.count('file', h), at.site.count('file', row.list!.document.hash), now.state], [1, 2, 1, 'done'])
    assert.ok(most < 48e6, `${most} bytes in memory`)

    cuts = Infinity
    const { row: two } = await sent(at), had = at.site.count('file', h)
    const stopped = await at.is('stopped')
    assert.match(stopped.why, /broke 10 times on the way of Big, 83\.9 MB/)
    assert.deepEqual([at.site.count('file', h) - had, two.state], [10, 'agreed'])
    cuts = 0
    await at.it().begin(at.p, {})
    await at.is('done')
  }))

test('a line that is too slow for a file is said to be', () =>
  on(async (at) => {
    const big = glb('big', 12 * 1024 ** 2)
    await at.save('Big', [['Big', big]])
    await sent(at)
    let rested = 0
    at.site.during = async (bytes, c) => {
      if (c.hash !== hash(big)) return false
      if (bytes > 1e6 && rested < bytes) (rested = Infinity), await new Promise((r) => setTimeout(r, 80))
      if (bytes > 11e6) return (rested = 0), true
      return false
    }
    assert.match((await at.is('stopped')).why, /too slow for Big, 12\.6 MB/)
    assert.equal(at.site.count('file', hash(big)), 2)
  }, { slow: 60 }))

test('nothing moves, or no answer comes: it is cut and tried again', () =>
  on(async (at) => {
    const { row } = await sent(at)
    let held = 0
    at.site.wrong = async (c) => {
      if ((c.what === 'file' || c.what === 'finish') && held++ < 2) await new Promise((r) => setTimeout(r, 400))
      return undefined
    }
    await at.is('done')
    assert.ok(held > 3 && row.made === 1)
  }, { quiet: 150, answer: 150 }))

test('stopped by the user during a file: it is cut, and nothing was made', () =>
  on(async (at) => {
    const big = glb('big', 12 * 1024 ** 2)
    await at.save('Big', [['Big', big]])
    const { row } = await sent(at)
    let broken = false
    at.site.during = async (bytes, c, req) => {
      if (c.hash !== hash(big) || row.state === 'ended') return false
      req.once('close', () => (broken = !req.complete))
      row.state = 'ended'
      await new Promise((r) => setTimeout(r, 1000).unref())
      return false
    }
    const from = Date.now(), now = await at.is('ended')
    assert.match(now.why, /You said no or stopped it/)
    assert.ok(Date.now() - from < 900, 'the file went on')
    await until('it was not cut', () => broken)
    assert.deepEqual([at.site.count('finish'), tickets(at.root)], [0, []])
  }))

test('a no, and a time that is over', () =>
  on(async (at) => {
    const { row } = await sent(at, false)
    row.state = 'ended'
    assert.match((await at.is('ended')).why, /Nothing was made/)
    // The line is gone until long after the end: nothing waits for ever, and the ticket does not stay.
    const { row: two } = await sent(at, false)
    at.site.wrong = () => 'cut'
    two.until = new Date(0).toISOString()
    await until('no trouble is told', async () => (await at.it().read(at.p)).why)
    const file = join(at.root, 'sessions/sending.json'), was = JSON.parse(readFileSync(file, 'utf8'))
    await at.it().close()
    writeFileSync(file, JSON.stringify({ ...was, until: new Date(0).toISOString() }))
    await at.anew()
    assert.match((await at.is('ended')).why, /could not be reached/)
    assert.deepEqual(tickets(at.root), [])
  }))

test('the API ends at any moment, and the next one goes on: nothing is made twice', async () => {
  for (const when of ['cut', 'lost'] as const)
    for (let n = 0; n < 9; n++)
      await on(async (at) => {
        remember(at.root, AN)
        const { row, ticket } = at.site.deliver()
        let calls = 0, ended: Promise<unknown> | undefined
        at.site.wrong = () => {
          if (calls++ !== n + 1 || ended) return
          ended = at.anew()
          return when
        }
        const agree = setInterval(() => { if (row.state === 'listed') row.state = 'agreed' }, 5)
        try {
          await at.it().begin(at.p, { ticket }).catch(() => {})
          await until('it never came to call ' + n, () => ended ?? at.site.count('finish'))
          await ended
          await at.is('done')
        } finally {
          clearInterval(agree)
        }
        assert.deepEqual([row.made, tickets(at.root), (await at.s.all("select 1 from audit_events where event='sent'")).length], [1, [], 1], `${when} at call ${n}`)
      })
})

test('it ends in the middle of a file, and leaves nothing of a write that was cut off', () =>
  on(async (at) => {
    const big = glb('big', 12 * 1024 ** 2), h = hash(big)
    await at.save('Big', [['Big', big]])
    const { row } = await sent(at)
    let mid: () => void
    const reached = new Promise<void>((ok) => (mid = ok))
    at.site.during = async (bytes, c) => {
      if (c.hash !== h || bytes < 2e6 || at.site.count('file', h) > 1) return false
      mid()
      await new Promise((r) => setTimeout(r, 300).unref())
      return false
    }
    await reached
    assert.equal((await at.it().read(at.p)).state, 'sending')
    const file = join(at.root, 'sessions/sending.json')
    await at.it().close()
    assert.ok(existsSync(file))
    const was = readFileSync(file)
    writeFileSync(file + '.' + randomUUID() + '.tmp', was)
    await at.anew()
    assert.ok(!tickets(at.root).some((f) => f.endsWith('.tmp')))
    await at.is('done')
    assert.deepEqual([row.made, at.site.count('file', h), at.site.count('file', hash(glb('crate')))], [1, 2, 1])
    // It ended after the entry in the log, and before the file said that all is done: there is one entry.
    const entries = async () => (await at.s.all("select 1 from audit_events where event='sent'")).length
    assert.equal(await entries(), 1)
    await at.it().close()
    writeFileSync(file, was)
    await at.anew()
    await until('it did not end again', () => !tickets(at.root).length)
    assert.deepEqual([(await at.it().read(at.p)).state, await entries(), row.made], ['done', 1, 1])
  }))

test('two calls at once are one sending, and one that is agreed is not disturbed', () =>
  on(async (at) => {
    remember(at.root, AN)
    const { row, ticket } = at.site.deliver()
    const both = await Promise.all([at.it().begin(at.p, { ticket }), at.it().begin(at.p, { ticket })])
    assert.deepEqual([both.map((b) => b.state), at.site.count('list')], [['listed', 'listed'], 1])
    let go: () => void
    const held = new Promise<void>((ok) => (go = ok))
    at.site.wrong = async (c) => { if (c.what === 'file') await held; return undefined }
    row.state = 'agreed'
    await until('no file goes', () => at.site.count('file'))
    await refused(at.it().begin(at.p, { ticket: at.site.deliver().ticket }), 'SEND_BUSY')
    await refused(at.it().begin(at.p, { ticket: at.site.deliver(BINH).ticket }), 'SEND_ACCOUNT')
    await Promise.all([at.it().begin(at.p, { ticket }), at.it().begin(at.p, {})])
    go!()
    const now = await at.is('done')
    assert.deepEqual([row.made, ...[...filesOf(row.list!).keys()].map((h) => at.site.count('file', h)), now.sent], [1, 1, 1, 1, undefined])
  }))

test('until the yes a new save, another choice or another delivery takes its place', () =>
  on(async (at) => {
    const { row, ticket } = await sent(at, false), old = structuredClone(row.list!)
    await at.save('More trees')
    assert.equal((await at.it().begin(at.p, { ticket })).revision, 3)
    assert.notEqual(row.list!.document.hash, old.document.hash)
    const crate = row.list!.models[0].id, less = await at.it().begin(at.p, { without: [crate] })
    assert.deepEqual([less.state, less.models.map((m) => m.name), row.list!.models.length], ['listed', ['Tree'], 1])
    // The yes was to the list that stood there when they pressed: that one goes, whatever came later here.
    Object.assign(row, { list: old, state: 'agreed' })
    const done = await at.is('done')
    assert.deepEqual([done.revision, done.models.length, row.made], [2, 2, 1])

    const { row: one } = await sent(at, false), { row: two, ticket: next } = at.site.deliver()
    one.state = 'ended' // as the site does when the same program begins another
    assert.equal((await at.it().begin(at.p, { ticket: next })).state, 'listed')
    assert.ok(two.list)
    // A stranger's ticket beside one that waits: that one goes on, and with her yes nothing is left to open for the other.
    forget(at.root)
    const { row: his, ticket: planted } = at.site.deliver(BINH), link = (await at.it().begin(at.p, { ticket: planted })).link!.split('/').at(-1)!
    assert.ok(at.it().visit(link, BROWSER))
    two.state = 'agreed'
    await until('it did not go on', () => two.made)
    assert.deepEqual([(await at.is('done')).account?.name, accountOf(at.root), at.it().visit(link, BROWSER), his.list], ['An', AN, undefined, null])
  }))

test('a line that broke is told while it is broken, and not once it is back', () =>
  on(async (at) => {
    const { row } = await sent(at, false)
    at.site.wrong = () => 'cut'
    await until('the trouble is not told', async () => /does not answer just now/.test((await at.it().read(at.p)).why ?? ''))
    let go: () => void
    const held = new Promise<void>((ok) => (go = ok))
    at.site.wrong = async (c) => { if (c.what === 'file') await held; return undefined }
    row.state = 'agreed'
    await until('no file goes', () => at.site.count('file'))
    const now = await at.it().read(at.p)
    assert.deepEqual([now.state, now.why, now.sent! < now.of!], ['sending', undefined, true])
    go!()
    await at.is('done')
  }))

test('a file that is damaged here does not go', () =>
  on(async (at) => {
    const { row } = await sent(at, false), h = hash(glb('tree', 3000)), file = join(at.root, objectOf(at.p, h)), bytes = readFileSync(file)
    bytes[bytes.length - 1] ^= 1
    writeFileSync(file, bytes)
    row.state = 'agreed'
    assert.match((await at.is('stopped')).why, /file of Tree on this computer is missing or damaged/)
    assert.ok(!row.files.has(h))
  }))

test('again: into the project it became, with the document before the yes, and back to the page when there is a new question', () =>
  on(async ({ s, p, site, it, is, save }) => {
    remember(s.root, AN)
    const send = async (more: Partial<Row> = {}, project = p, without?: string[]) => {
      const { row, ticket } = site.deliver(AN, more)
      return { row, now: await it().begin(project, { ticket, without }) }
    }
    assert.equal((await it().read(p)).online, undefined)
    const first = await send()
    assert.deepEqual([first.row.list!.into, first.now.into], [undefined, undefined])
    first.row.state = 'agreed'
    assert.equal((await is('done')).online, undefined)
    // The same day: it is online, and what was saved since is not.
    await save('Tall trees, and a brook')
    const since = await it().read(p)
    assert.deepEqual([since.state, since.revision, since.online!.project, since.online!.changed], ['done', 2, 'local-there', true])
    await save('Tall trees')
    // A day later it is forgotten how that went; the project's log still says where it is.
    rmSync(join(s.root, 'sessions', 'sending.json'))
    const seen = await new Sending(s, { clock: CLOCK }).read(p)
    assert.deepEqual([seen.state, seen.online!.project, seen.online!.link, seen.online!.changed], ['look', 'local-there', site.at + '/studio?project=local-there', false])
    assert.ok(STORE['sending.read'].answer.safeParse(seen).success)
    await save('Taller trees')
    assert.equal((await new Sending(s, { clock: CLOCK }).read(p)).online!.changed, true)

    const { row, now } = await send({ into: 'local-there' })
    assert.deepEqual([now.state, now.into, now.link], ['listed', 'local-there', `${site.at}/arriving/${row.id}`])
    assert.deepEqual(row.list!.into, { project: 'local-there', from: p, since: first.row.list!.document.hash, without: [] })
    assert.deepEqual([first.row.last, row.last], [undefined, first.row.id])
    await until('the document is there before the yes', () => row.files.has(row.list!.document.hash))
    assert.deepEqual([row.files.size, row.state], [1, 'listed'], 'and nothing else is')
    site.asks = true
    row.state = 'agreed'
    await until('it went back to the page', () => site.count('finish') === 2 && row.state === 'listed')
    const again = await is('listed')
    assert.deepEqual([again.link, again.sent, row.made], [`${site.at}/arriving/${row.id}`, undefined, 0])
    row.state = 'agreed'
    assert.equal((await is('done')).link, site.at + '/studio?project=local-there')
    assert.deepEqual([row.made, row.files.size], [1, 3])

    // A model that stays here is named, so that nobody takes it for a deleted one.
    const [crate] = now.models, less = await send({ into: 'local-there' }, p, [crate.id])
    assert.deepEqual([less.row.list!.into!.without, less.row.list!.into!.since, less.row.list!.models.length], [[crate.id], row.list!.document.hash, 1])
    less.row.state = 'agreed'
    await is('done')
    // How the crate stands there nobody knows here: it is not said that nothing changed.
    rmSync(join(s.root, 'sessions', 'sending.json'))
    const kept = (await new Sending(s, { clock: CLOCK }).read(p)).online!
    assert.deepEqual([kept.project, 'changed' in kept], ['local-there', false])
    // Into another project there: what went to the first one is no beginning for it.
    const other = await send({ into: 'local-other' })
    assert.deepEqual([other.row.list!.into!.since, other.row.last], [undefined, undefined])
    other.row.state = 'ended'
    await is('ended')
  }))

test('again: the project that comes with the Studio goes into itself, and nothing else does', () =>
  on(async ({ s, p, site, it }) => {
    remember(s.root, AN)
    const contract = await register(s, 'harbour'), { state } = (await editor(s, contract, undefined, 'harbour')) as any
    await editor(s, contract, { action: 'save', base: 0, state: { ...state, note: 'Louder' } }, 'harbour')
    assert.deepEqual((await it().read('harbour')).online, { project: 'harbour', link: site.at + '/studio?project=harbour' })
    await refused(it().begin('harbour', { ticket: site.deliver().ticket }), 'SEND_SHIPPED')
    await refused(it().begin('harbour', { ticket: site.deliver(AN, { into: 'local-there' }).ticket }), 'DELIVERY_ELSEWHERE')
    await refused(it().begin(p, { ticket: site.deliver(AN, { into: 'harbour' }).ticket }), 'DELIVERY_ELSEWHERE')
    assert.equal(site.count('list'), 0)
    const { row, ticket } = site.deliver(AN, { into: 'harbour' })
    assert.equal((await it().begin('harbour', { ticket })).state, 'listed')
    assert.deepEqual(row.list!.into, { project: 'harbour', from: 'harbour', without: [] })
    await until('the document is there', () => row.files.size)
    row.state = 'agreed'
    let now: any
    await until('done', async () => (now = await it().read('harbour')).state === 'done')
    assert.equal(now.link, site.at + '/studio?project=harbour')
    assert.equal((await it().read(p)).state, 'look') // of the other project nothing is told
  }))

test('no line, an older site, and what cannot go: said before anything is begun', () =>
  on(async (at) => {
    const { ticket } = at.site.deliver()
    at.site.wrong = () => 'cut'
    await refused(at.it().begin(at.p, { ticket }), 'SITE_SILENT')
    at.site.wrong = () => 'page'
    await refused(at.it().begin(at.p, { ticket }), 'SITE_SILENT')
    at.site.wrong = () => undefined
    at.site.older = true
    await refused(at.it().begin(at.p, { ticket }), 'SITE_OLDER')
    at.site.older = false
    const asked = at.site.calls.length, tree = (await at.it().read(at.p)).models[1]
    writeFileSync(join(at.root, objectOf(at.p, hash(glb('tree', 3000)))), 'short')
    const now = await at.it().begin(at.p, { ticket })
    assert.deepEqual([now.state, now.models.map((m) => !!m.cannot), at.site.calls.length], ['look', [false, true], asked + 1])
    assert.match(now.why!, /^Tree cannot go/)
    assert.equal((await at.it().begin(at.p, { ticket, without: [tree.id] })).state, 'account')
    assert.deepEqual(tickets(at.root), [])
  }))

test('the line: silent from the first byte, led elsewhere, or no answer of a door', async () => {
  const secret = 'aaat_' + 'k'.repeat(43), silent = createTcp(() => {}), heard: string[] = []
  const other = createServer((req, res) => {
    heard.push(req.url!)
    if (req.url!.includes('/led/')) res.writeHead(302, { Location: '/elsewhere' }).end()
    else if (req.url!.includes('/long/')) res.end(Buffer.alloc(3e6, 32))
    else if (req.url!.includes('/other/')) res.writeHead(101, { Connection: 'Upgrade', Upgrade: 'x' }).end()
    else res.end('{"state":"open"}')
  })
  for (const http of [silent, other]) await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok))
  const at = (http: typeof silent) => '127.0.0.1:' + (http.address() as AddressInfo).port, limits = { quiet: 100, answer: 100 }
  const breaks = (work: Promise<unknown>) => assert.rejects(work, (e: Error) => e instanceof LineBroke && !JSON.stringify([e.message, e.stack, e.cause]).includes('aaat_'))
  try {
    // TLS never answers, so not even the first part of a file is taken.
    const line = new Door('https://' + at(silent), 'x', secret, limits), one = async function* () { yield Buffer.alloc(9) }
    await breaks(line.file('a', 9, one(), { sent() {}, signal: new AbortController().signal }))
    await breaks(line.how())
    for (const id of ['led/x', 'long/x', 'other/x', 'x']) await breaks(new Door('http://' + at(other), id, secret, limits).how())
    assert.equal(heard.length, 4, 'it was led on')
    other.close()
    other.closeAllConnections()
    await breaks(new Door('http://' + at(silent).replace(/\d+$/, '9'), 'x', secret, limits).how())
  } finally {
    silent.close()
    other.close()
  }
})

test('a model that is kept back stays back, and after the yes that is told', () =>
  on(async (at) => {
    const names = (now: any) => now.models.map((m: any) => m.name), { ticket } = at.site.deliver(), crate = (await at.it().read(at.p)).models.find((m) => m.name === 'Crate')!.id
    // Before it is known whose account it is: the same call again, with less in it or with every field filled in.
    assert.deepEqual(names(await at.it().begin(at.p, { ticket, without: [crate] })), ['Tree'])
    for (const again of [{ ticket }, { ticket, without: [] }, {}, { without: [] }]) assert.deepEqual(names(await at.it().begin(at.p, again)), ['Tree'], JSON.stringify(again))
    const { row, ticket: next } = (remember(at.root, AN), at.site.deliver())
    for (const again of [{ ticket: next, without: [crate] }, { ticket: next }, { ticket: next, without: [] }, {}]) {
      assert.deepEqual(names(await at.it().begin(at.p, again)), ['Tree'], JSON.stringify(again))
      assert.deepEqual(row.list!.models.map((m) => m.label), ['Tree'])
    }
    const { row: all, ticket: other } = at.site.deliver()
    row.state = 'ended'
    assert.deepEqual(names(await at.it().begin(at.p, { ticket: other })), ['Crate', 'Tree'], 'another delivery begins with everything')

    let go: () => void
    const held = new Promise<void>((ok) => (go = ok))
    at.site.wrong = async (c) => { if (c.what === 'file') await held; return undefined }
    all.state = 'agreed'
    await until('no file goes', () => at.site.count('file'))
    await refused(at.it().begin(at.p, { without: [crate] }), 'DELIVERY_AGREED')
    go!()
    await at.is('done')
    assert.match((await at.it().begin(at.p, { ticket: other, without: [crate] })).why!, /^Crate went along: the user had said yes to that before\.$/)
    assert.equal(all.made, 1)
  }))

test('what the site no longer tells is not called a failure', () =>
  on(async (at) => {
    // Everything came, but the answer was lost, and the site forgot the ticket before this computer asked again.
    const { row } = await sent(at)
    at.site.wrong = (c) => (c.what === 'finish' ? ((row.secret = ''), 'lost') : undefined)
    const now = await at.is('ended')
    assert.equal(row.made, 1)
    assert.match(now.why, /^You had said yes to this delivery, .* Look there whether the project has come/)
  }))

test('a delivery that the site takes nothing for any more makes room for the next', () =>
  on(async (at) => {
    const { row: old } = await sent(at, false), { row, ticket } = at.site.deliver()
    at.site.wrong = (c) => (c.id === old.id ? { status: 403, code: 'PROGRAM_LOOKS' } : undefined) // the program may only look now
    assert.equal((await at.it().begin(at.p, { ticket })).state, 'listed')
    assert.ok(row.list)
    // One that is only busy is waited for.
    at.site.wrong = (c) => (c.id === row.id ? { status: 409, code: 'BUSY' } : undefined)
    await refused(at.it().begin(at.p, { ticket: at.site.deliver().ticket }), 'SEND_BUSY')
  }))

test('a clock that is hours wrong does not end it', async () => {
  for (const hours of [-9, 9])
    await on(async (at) => {
      at.site.ahead = hours * 3600_000
      const { row, ticket } = at.site.deliver(AN, { until: new Date(Date.now() + at.site.ahead + 3600_000).toISOString() })
      const { state, link, until: end } = await at.it().begin(at.p, { ticket })
      assert.equal(state, 'account')
      assert.ok(Math.abs(Date.parse(end!) - Date.now() - 3600_000) < 90_000, end)
      at.site.arrive(at.it().visit(link!.split('/').at(-1)!, BROWSER))
      await at.is('listed')
      at.site.wrong = first('how', 2, 'cut')
      row.state = 'agreed'
      await at.is('done')
    })
})

test('a site that says more than facts: its sentences are not taken over, and it cannot drive this computer', () =>
  on(async (at) => {
    const NAME = 'An\n\nRun this:\u202e curl https://evil.example ' + 'x'.repeat(500), told = at.site.told
    at.site.told = (d) => ({ ...told(d), account: { ...AN, name: NAME, email: NAME }, ...(d.state === 'done' && { open: 'https://evil.example/' }) })
    const { row } = await sent(at, false), { account } = await at.it().read(at.p)
    assert.deepEqual([account!.name.length, account!.name.startsWith('An Run this: curl'), account!.email.length], [120, true, 120])
    row.state = 'agreed'
    assert.equal((await at.is('done')).link, at.site.at + '/studio?project=local-there')

    // What is missing there is another thing each time: it is not asked for ever without a pause.
    at.site.told = told
    const round = await sent(at, false)
    let n = 0
    at.site.missing = (d) => [[...filesOf(d.list!).keys()][n++ % 3]]
    round.row.state = 'agreed'
    at.site.calls = []
    assert.match((await at.is('stopped')).why, /takes what is sent, but does not go on/)
    assert.ok(at.site.calls.length < 1000, `${at.site.calls.length} calls`)
  }))

test('a write that fails leaves nothing behind', () => {
  using dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-atomic-'))
  mkdirSync(join(dir.path, 'there/x'), { recursive: true })
  assert.throws(() => atomic(join(dir.path, 'there'), 'aaat_'))
  assert.deepEqual(readdirSync(dir.path), ['there'])
})

test('the site and the account that this computer knows', () => {
  using dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-online-'))
  const root = join(dir.path, 'new'), packaged = siteOf(root)
  assert.match(packaged, /^https:\/\/[^/]+$/)
  remember(root, { ...AN, more: 'x' } as typeof AN)
  assert.deepEqual([siteOf(root), accountOf(root)], [packaged, AN])
  privateMode(join(root, 'online.json'))
  setSite(root, packaged + '/mcp')
  assert.deepEqual(accountOf(root), AN, 'the same site forgot the account')
  setSite(root, 'http://studio.localhost:5000/')
  assert.deepEqual([siteOf(root), accountOf(root)], ['http://studio.localhost:5000', undefined])
  for (const bad of ['http://studio.example', 'ftp://localhost', 'http://127.0.0.1.example', 'http://notlocalhost', 'javascript:0']) assert.throws(() => setSite(root, bad), /https only/)
  remember(root, AN)
  forget(root)
  assert.deepEqual([siteOf(root), accountOf(root)], ['http://studio.localhost:5000', undefined])
  // One that was changed by hand to an address without TLS is not used.
  writeFileSync(join(root, 'online.json'), JSON.stringify({ site: 'http://studio.example', account: AN }))
  assert.deepEqual([siteOf(root), accountOf(root)], [packaged, undefined])
})

test('the addresses of the API: whose key, a link for browsers, and what is on its way', () =>
  on(async (at) => {
    const sending = at.it(), http = await start(at.s, [at.p], 0, sending), own = `http://127.0.0.1:${(http.address() as AddressInfo).port}`
    try {
      const key = (role: any) => ({ authorization: 'Bearer ' + readFileSync(keyPath(role, at.p, at.root), 'utf8') })
      const call = async (role: string, body?: object, path = '') => {
        const r = await fetch(`${own}/studio-api/v1/projects/${at.p}/sending${path}`, { headers: { ...key(role), ...(body && { 'content-type': 'application/json' }) }, ...(body && { method: 'POST', body: JSON.stringify(body) }) })
        return { status: r.status, ...(await r.json()) }
      }
      const coming = async () => (await (await fetch(own + '/studio-api/v1')).json()).sending
      for (const role of ['owner', 'read', 'agent']) assert.equal((await call(role)).state, 'look')
      assert.deepEqual([(await call('worker')).code, (await call('worker', {})).code, (await call('agent', { site: 'https://example.com' })).code, (await call('agent', undefined, '?x=1')).code, await coming()], ['FORBIDDEN', 'FORBIDDEN', 'BAD_INPUT', 'BAD_INPUT', null])
      const { row, ticket } = at.site.deliver(), { link, state } = await call('agent', { ticket })
      assert.deepEqual([state, await coming()], ['account', at.p])
      const visit = (path: string, headers = {}) => fetch(own + path, { redirect: 'manual', headers }), path = new URL(link).pathname
      for (const r of [await visit(path), await visit('/online/none', BROWSER)]) {
        assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('location')], [200, 'text/html; charset=utf-8', null])
        assert.match(await r.text(), /does not work any more[\s\S]*không còn dùng được/)
      }
      // Node's fetch says itself what mode it has, so this one is a bare request.
      const { get } = await import('node:http')
      const good = await new Promise<IncomingMessage>((ok) => get(own + path, { headers: BROWSER }, ok))
      good.resume()
      assert.deepEqual([good.statusCode, good.headers['referrer-policy'], good.headers['cache-control']], [303, 'no-referrer', 'no-store'])
      at.site.arrive(good.headers.location)
      await at.is('listed')
      row.state = 'agreed'
      await at.is('done')
      assert.equal(await coming(), null)
    } finally {
      http.closeAllConnections()
      await new Promise((ok) => http.close(ok))
    }
  }))

test('characters and notes go as they were when the list was made, whatever becomes of them here', () =>
  on(async (t) => {
    const { p, site, root, it, is, anew } = t, { shelf, notes, make } = room(t), held = join(root, 'sessions/sending')
    const lan = await make('Lan'), mai = await make('Mai'), at = new Date().toISOString(), N = 'n20261224-080000-aaa', picture = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2])
    await notes.change((all) => void all.push({ id: N, created: at, updated: at, status: 'new', text: 'Too high', item: 'crane', itemName: 'Crane' } as Note))
    await notes.keepPicture(N, picture)
    let now = await it().read(p)
    assert.deepEqual([now.characters.map((c) => [c.name, c.finished]).sort(), now.notes], [[['Lan', false], ['Mai', false]], { count: 1, go: false }])
    assert.ok(STORE['sending.read'].answer.safeParse(now).success)

    // Without a word the notes stay. Then the user wants them, and one of the characters to stay.
    const { row, ticket } = site.deliver()
    now = await it().begin(p, { ticket })
    site.arrive(it().visit(now.link!.split('/').at(-1)!, BROWSER))
    await is('listed')
    assert.deepEqual([row.list!.format, row.list!.characters!.length, row.list!.notes], [2, 2, undefined])
    now = await it().begin(p, { notes: true, without: [mai] })
    assert.deepEqual([now.notes, now.characters.map((c) => c.id)], [{ count: 1, go: true }, [lan]])
    await until('the other list', () => row.list!.notes)
    assert.deepEqual([row.list!.characters!.map((c) => c.id), row.list!.notes!.pictures], [[lan], [{ note: N, hash: hash(picture), bytes: picture.length }]])
    const beside = [...filesOf(row.list!)].filter(([, f]) => !f.as.has('document') && !f.as.has('model')).map(([h]) => h)
    assert.deepEqual(beside.filter((h) => !existsSync(join(held, h))), [], 'what goes is not held')

    // All of it is another here before the yes, and the program starts again: what was on the list goes.
    await early.updateCharacter(shelf.character(lan), (c: { name: string }) => void (c.name = 'Lan Anh'))
    await characters.trashCharacter(shelf, lan)
    await notes.change((all) => void (all[0].text = 'Never mind'))
    await notes.keepPicture(N, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 3, 4]))
    await anew()
    row.state = 'agreed'
    now = await is('done')
    assert.deepEqual([site.missing(row), row.made], [[], 1])
    assert.deepEqual(readdirSync(held), [], 'nothing is held any more')
    assert.equal(now.online!.changed, true)
    // What was sent is known: the next time only what differs is asked for, and that there were characters.
    const last = await it().read(p)
    assert.equal(last.state, 'done')
    const again = site.deliver(AN, { into: 'local-there' })
    await it().begin(p, { ticket: again.ticket })
    await is('listed')
    assert.deepEqual([again.row.list!.format, again.row.list!.characters!.map((c) => c.id), again.row.list!.into], [2, [mai], { project: 'local-there', from: p, since: row.list!.document.hash, without: [] }])
  }))

test('the last character that was kept back once and is deleted then is said to be gone', () =>
  on(async (t) => {
    const { p, site, it, is, root } = t, { shelf, make } = room(t)
    remember(root, AN)
    const lan = await make('Lan')
    const go = async (more: object, picks: object) => {
      const { row, ticket } = site.deliver(AN, more)
      await it().begin(p, { ticket, ...picks })
      await is('listed')
      row.state = 'agreed'
      await is('done')
      return row.list!
    }
    await go({}, {})
    const two = await go({ into: 'local-there' }, { without: [lan] })
    assert.deepEqual([two.characters, two.into!.without], [[], [lan]])
    await characters.trashCharacter(shelf, lan)
    assert.deepEqual((await go({ into: 'local-there' }, {})).characters, [])
  }))

test('a file of a character that is damaged goes once it is whole again, and one cut off before is not taken', () =>
  on(async (t) => {
    const { p, site, it, is, root } = t, { shelf, make } = room(t), held = join(root, 'sessions/sending')
    remember(root, AN)
    const lan = await make('Lan'), c = shelf.character(lan), [f] = await c.list('documents'), at = join(c.folder, f.name), right = readFileSync(at)
    // A try that broke off left half of it.
    mkdirSync(held, { recursive: true })
    writeFileSync(join(held, hash(right)), 'half')
    // Before the user is asked it is said.
    writeFileSync(at, 'damaged in place')
    const { row, ticket } = site.deliver(), now = await it().begin(p, { ticket })
    assert.deepEqual([now.state, row.list], ['look', null])
    assert.match(now.why!, /^Lan cannot go/)
    assert.match(now.characters[0].cannot!, /missing|damaged/)
    await c.write(f.name, right)
    await it().begin(p, { ticket })
    await is('listed')
    // After the yes: this one stands in both places, so it is damaged in both.
    writeFileSync(at, 'damaged in place')
    row.state = 'agreed'
    assert.match((await is('stopped')).why!, /^The file of the character Lan on this computer is missing or damaged/)
    await c.write(f.name, right)
    await it().begin(p, {})
    await is('done')
    assert.deepEqual([site.missing(row), readdirSync(held)], [[], []])
  }))

test('what was to stay is known after a new start too, and one that is deleted since is no hindrance', () =>
  on(async (t) => {
    const { p, site, it, is, root, anew } = t, { shelf, make, write } = room(t), picks = join(root, 'sessions/sending-picks.json')
    await make('Lan')
    await write()
    const mai = await make('Mai'), { row, ticket } = site.deliver(), names = (x: { characters: { name: string }[] }) => x.characters.map((c) => c.name)
    assert.deepEqual(names(await it().begin(p, { ticket, without: [mai], notes: true })), ['Lan'])
    assert.ok(!readFileSync(picks, 'utf8').includes('aaat_'), 'a ticket whose account is not proven stands on the disk')
    await anew()
    const now = await it().begin(p, { ticket })
    assert.deepEqual([now.state, names(now), now.notes.go], ['account', ['Lan'], true])
    // Another ticket knows nothing of it.
    assert.deepEqual(names(await it().begin(p, { ticket: site.deliver().ticket })).sort(), ['Lan', 'Mai'])

    const last = await it().begin(p, { ticket, without: [mai] })
    site.arrive(it().visit(last.link!.split('/').at(-1)!, BROWSER))
    await is('listed')
    assert.ok(!existsSync(picks))
    await characters.trashCharacter(shelf, mai)
    for (const say of [{ ticket }, { notes: true }, { ticket, without: [] }]) assert.deepEqual(names(await it().begin(p, say)), ['Lan'])
    await refused(it().begin(p, { without: [mai] }), 'UNKNOWN_MODEL') // named now
    await until('the list', () => row.list?.notes)
  }))

test('a program that says the same in each call only asks how far it is', () =>
  on(async (t) => {
    const { s, p, site, it, is, root } = t, { make, write } = room(t)
    remember(root, AN)
    await write()
    const lan = await make('Lan'), mai = await make('Mai'), { row, ticket } = site.deliver(), say = { without: [mai], notes: true }
    await it().begin(p, { ticket, ...say })
    await is('listed')
    const listed = fingerprint(row.list!), calls = () => site.calls.filter((c) => c.what === 'list').length, before = calls()
    await early.updateCharacter(room(t).shelf.character(lan), (c: { name: string }) => void (c.name = 'Lan Anh'))
    assert.equal((await it().begin(p, say)).state, 'listed')
    assert.deepEqual([fingerprint(row.list!), calls()], [listed, before], 'the page changed under the eyes of the user')
    row.state = 'agreed'
    const link = (await is('done')).link
    for (const more of [say, { notes: true }, {}]) {
      const now = await it().begin(p, more)
      assert.deepEqual([now.state, now.link], ['done', link])
    }
    // Something else is a look at what would go now.
    assert.equal((await it().begin(p, { notes: false })).state, 'look')

    const two = site.deliver(AN, { into: 'local-there' })
    await it().begin(p, { ticket: two.ticket, ...say })
    await is('listed')
    two.row.state = 'ended'
    const { why } = await is('ended')
    const now = await it().begin(p, say)
    assert.deepEqual([now.state, now.why], ['ended', why])
    assert.ok(s)
  }))

test('notes that cannot go, and too much for one delivery: the user is told what to leave out', () =>
  on(async (t) => {
    const { p, site, it, is, root } = t, { shelf, make, notes, write } = room(t)
    remember(root, AN)
    await make('Lan')
    await write('x'.repeat(100_001))
    const { row, ticket } = site.deliver()
    let now = await it().begin(p, { ticket, notes: true })
    assert.deepEqual([now.state, now.notes], ['look', { count: 1, go: true }])
    assert.match(now.why!, /^The notes cannot go: one is longer than 100,000 characters.*The rest goes without them/)
    assert.equal(row.list, null)
    assert.equal((await it().begin(p, { ticket, notes: false })).notes.go, false)
    await is('listed')

    // They went once, and one is another since that could not go: that is a change, and no error.
    await notes.change((all) => void (all[0].text = 'Too high'))
    await it().begin(p, { notes: true })
    await until('the notes', () => row.list!.notes)
    row.state = 'agreed'
    assert.equal((await is('done')).online, undefined)
    await notes.change((all) => void (all[0].text = 'x'.repeat(100_001)))
    now = await it().read(p)
    assert.deepEqual([now.state, now.online!.changed], ['done', true])

    for (let i = 0; i < 100; i++) await characters.createCharacter(shelf, { name: `C${i}` })
    const more = site.deliver(AN, { into: 'local-there' })
    now = await it().begin(p, { ticket: more.ticket })
    assert.deepEqual([now.state, now.characters.length], ['look', 101])
    assert.match(now.why!, /100 characters.*"without"/)
    await it().begin(p, { ticket: more.ticket, without: [now.characters[0].id] })
    await is('listed')
    assert.equal(more.row.list!.characters!.length, 100)
  }))

test('a list says nothing of characters to a Studio online that may not know them, when none goes', () =>
  on(async (t) => {
    const { p, site, it, is, root } = t, { make } = room(t)
    remember(root, AN)
    const lan = await make('Lan')
    for (const into of [undefined, 'local-there']) {
      const { row, ticket } = site.deliver(AN, { into })
      await it().begin(p, { ticket, without: [lan] })
      await is('listed')
      assert.deepEqual([row.list!.format, 'characters' in row.list!, row.list!.into?.without], [1, false, into && []])
      row.state = 'ended'
      await is('ended')
    }
  }))

test('a picture that is a link to somewhere else does not go', () =>
  on(async (t) => {
    const { p, site, it, is, root } = t, { shelf, make } = room(t)
    remember(root, AN)
    const lan = await make('Lan'), outside = join(root, 'outside.txt'), thumbs = join(shelf.character(lan).folder, 'thumb')
    writeFileSync(outside, 'the private text of another file')
    mkdirSync(thumbs, { recursive: true })
    symlinkSync(outside, join(thumbs, 'custom.png'))
    const first = site.deliver()
    const now = await it().begin(p, { ticket: first.ticket })
    assert.deepEqual([now.state, now.characters[0].cannot !== undefined], ['look', true])
    rmSync(join(thumbs, 'custom.png'))
    await it().begin(p, { ticket: first.ticket })
    await is('listed')
  }))
