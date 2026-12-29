// How a project comes from the user's account online to this computer (fetching.ts, door.ts), with a stand-in for the site that
// packs with the same functions out of a store of its own. The real one is in tests/hosted-sending.mjs.
import '../../../tests/lib/tmp.mjs'
import { existsSync, mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mayEdit } from '../changes.ts'
import { keyPath } from '../client.ts'
import { fingerprint, hash, objectOf } from '../db.ts'
import { placed, putAside, type Contents } from '../delivery.ts'
import { editor } from '../editor.ts'
import { Fetching } from '../fetching.ts'
import { LocalStore } from '../local.ts'
import { notesStore } from '../notes.ts'
import { remember, setSite } from '../online.ts'
import { lastOf, pack } from '../packing.ts'
import { insertProject } from '../projects.ts'
import { Sending } from '../sending.ts'
import { start } from '../server.ts'
import { takeModel } from '../uploads.ts'
import { register } from '../catalog.ts'

const load = (file: string) => import(new URL('../../../' + file, import.meta.url).href)
const [studio, { shelfOf }, characters, early, sample, { readProject }, { requestStore }] = await Promise.all(
  ['apps/api/avatar/studio.mjs', 'apps/api/avatar/store/folders.mjs', 'apps/api/avatar/store/characters.mjs', 'pipelines/avatar/early-store.mjs', 'tests/lib/avatar-sample.mjs', 'apps/api/avatar/store/project-folder.mjs', 'apps/api/avatar/requests/store.mjs'].map(load),
)
const AN = { id: 'an', name: 'An', email: 'a…@example.com' }, BINH = { id: 'binh', name: 'Bình', email: 'b…@example.com' }
const BROWSER = { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', 'sec-fetch-site': 'cross-site' }
const CLOCK = { begin: 3000, watch: 15, pause: 5, longest: 20, quiet: 1500, answer: 1500, least: 10 }
const glb = (name: string, fill = 0) => {
  const text = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ name }] })
  const json = Buffer.from(text + ' '.repeat(3 - ((Buffer.byteLength(text) + 3) % 4))), head = Buffer.alloc(20), chunk = Buffer.alloc(fill && 8)
  if (fill) [fill, 0x004e4942].forEach((v, i) => chunk.writeUInt32LE(v, i * 4))
  ;[0x46546c67, 2, 20 + json.length + chunk.length + fill, json.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4))
  return Buffer.concat([head, json, chunk, Buffer.alloc(fill, 7)])
}
const closing: (() => unknown)[] = []
afterEach(async () => {
  for (const close of closing.splice(0).reverse()) await close()
})
const until = async <T>(is: () => T | Promise<T>, what: string | (() => string)): Promise<NonNullable<T>> => {
  for (const end = Date.now() + 8_000; ; await new Promise((r) => setTimeout(r, 10))) {
    const now = await is()
    if (now) return now
    assert.ok(Date.now() < end, typeof what === 'string' ? what : what())
  }
}
async function store() {
  const dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-fetching-')), s = await LocalStore.open(dir.path)
  // SQLite and the writer lock must both be released before Windows can remove the fixture.
  closing.push(async () => {
    await s.close()
    dir.remove()
  })
  return s
}
/** A save of a project, as the window makes it. */
async function save(s: LocalStore, project: string, change: Record<string, unknown>, upload?: [string, Buffer]) {
  const contract = await register(s, project), { revision, state } = (await editor(s, contract, undefined, project)) as unknown as Saved
  const sent = upload && { label: upload[0], hash: (await takeModel(s.files, project, (async function* () { yield upload[1] })())).hash }
  return editor(s, contract, { action: 'save', base: revision, state: { ...state, view: '', ...change }, ...(sent && { upload: sent }) }, project)
}
type Saved = { revision: number; state: { note: string; labels: Record<string, string>; models: { id: string; label: string }[] } }
const now = async (s: LocalStore, project: string) => (await editor(s, await register(s, project), undefined, project)) as unknown as Saved

interface Row { id: string; project: string; account: typeof AN; secret: string; state: string; link?: string; word?: string; list?: Contents; revision?: number; notes: boolean; until: string }
/** The site: its own store, and the door of a delivery that goes back (apps/host/deliveries.ts, give). */
class Site {
  rows = new Map<string, Row>()
  asked: string[] = []
  wrong: (what: string) => 'cut' | number | undefined = () => undefined
  s!: LocalStore
  at = ''
  http = createServer(async (req, res) => {
    const [, id, file, what = file ? 'file' : 'how'] = /^\/api\/v1\/deliveries\/([\w-]{36})(?:\/files\/(\w{64})|\/(\w+))?$/.exec(req.url ?? '') ?? [], d = this.rows.get(id)
    const say = (status: number, doc: unknown) => void res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(doc)), no = (status: number, code: string) => say(status, { code, message: code, hint: '' })
    this.asked.push(what)
    if (!d || req.headers.authorization !== 'Bearer ' + d.secret) return no(401, 'TICKET_REFUSED')
    const bad = this.wrong(what)
    if (bad === 'cut') return void req.socket.destroy()
    if (bad) return no(bad, 'BUSY')
    const carried = !!d.word && req.headers['studio-word'] === d.word
    const told = () => say(200, { delivery: d.id, state: d.state, name: 'Rừng', until: d.until, account: d.account, computer: null, listed: null, back: { project: d.project, carried } })
    if (what === 'how' && req.method === 'POST') {
      let said = ''
      for await (const part of req) said += part
      const { link } = JSON.parse(said)
      if (d.link ? d.link !== link : d.state !== 'open') return no(409, 'TICKET_USED')
      return (d.link = link), told()
    }
    if (what === 'how') return told()
    if (d.state === 'ended') return no(409, 'DELIVERY_OVER')
    if (!carried) return no(409, 'DELIVERY_WAITS')
    if (what === 'contents') return say(200, d.list)
    if (what === 'finish' || what === 'stop') return (d.state = what === 'finish' ? 'done' : 'ended'), told()
    const { bytes, parts } = placed(this.s.files, d.project, d.list!, file)
    res.writeHead(200, { 'Content-Length': bytes })
    for await (const part of parts) res.write(part)
    res.end()
  })
  async open() {
    this.s = await store()
    await new Promise<void>((r) => this.http.listen(0, '127.0.0.1', r))
    this.at = 'http://127.0.0.1:' + (this.http.address() as AddressInfo).port
    closing.push(() => (this.http.closeAllConnections(), this.http.close()))
    return this
  }
  ticket(project: string, { account = AN, notes = false } = {}) {
    const d: Row = { id: randomUUID(), project, account, secret: 'aaat_' + randomBytes(32).toString('base64url'), state: 'open', notes, until: new Date(Date.now() + 3600_000).toISOString() }
    this.rows.set(d.id, d)
    return { d, ticket: `${d.id}.${d.secret}` }
  }
  /** Her yes: the word that her browser takes along. */
  async yes(d: Row) {
    if (d.state === 'open') {
      const it = await pack(this.s, d.project, { notes: d.notes, into: { project: d.project, characters: true } })
      await putAside(this.s.files, d.project, it)
      Object.assign(d, { list: it.list, revision: it.revision, state: 'agreed' })
    }
    return (d.word = randomBytes(32).toString('base64url'))
  }
}
/** The Studio on this computer with one project, "Bản nháp", and a browser that opens its links. */
async function computer(site: Site) {
  const s = await store(), { id: draft } = await insertProject(s, { name: 'Bản nháp' })
  setSite(s.root, site.at)
  let http: Awaited<ReturnType<typeof start>>
  const at = () => 'http://127.0.0.1:' + (http.address() as AddressInfo).port, port = () => (http.address() as AddressInfo).port
  let fetching = new Fetching(s, { port, clock: CLOCK })
  const sending = new Sending(s, { port })
  // The one of now, also after a new start.
  const current = new Proxy({} as Fetching, {
    get: (_, name) => { const v = (fetching as any)[name]; return typeof v === 'function' ? v.bind(fetching) : v },
    set: (_, name, v) => Reflect.set(fetching, name, v),
  })
  http = await start(s, [draft], 0, sending, current)
  closing.push(() => Promise.all([fetching.close(), sending.close(), new Promise((r) => (http.closeAllConnections(), http.close(r)))]))
  const read = () => fetching.read()
  const api = async (body?: unknown) => {
    const r = await fetch(`${at()}/studio-api/v1/projects/${draft}/fetching`, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + readFileSync(keyPath('read', draft, s.root), 'utf8'), 'content-type': 'application/json', 'x-studio-by': 'Claude Code' }, ...(body ? { body: JSON.stringify(body) } : {}) })
    return { status: r.status, json: await r.json() as any }
  }
  let cookie = ''
  const { request } = await import('node:http')
  const visit = (path: string, { form, headers = BROWSER, jar = true }: { form?: Record<string, string>; headers?: Record<string, string>; jar?: boolean } = {}) =>
    new Promise<{ status: number; to?: string; text: string }>((ok, fail) => {
      const body = form && new URLSearchParams(form).toString()
      const req = request(new URL(path, at()), { method: form ? 'POST' : 'GET', headers: { ...headers, ...(form && { 'sec-fetch-site': 'same-origin', origin: at(), 'content-type': 'application/x-www-form-urlencoded', 'content-length': String(Buffer.byteLength(body!)) }), ...(jar && cookie && { cookie }) } }, async (res) => {
        let text = ''
        for await (const part of res) text += part
        const set = res.headers['set-cookie']?.[0]
        if (set && jar) cookie = set.split(';')[0]
        ok({ status: res.statusCode!, to: res.headers.location, text })
      }).on('error', fail)
      req.end(body)
    })
  const is = (state: string) => until(() => read().state === state, () => `not ${state}: ${JSON.stringify(read())} ${site.asked.slice(-8)}`)
  return {
    s, draft, api, visit, read, is, at, sending,
    /** Her whole way through the browser: the link, the yes there, and back. */
    async through(d: Row) {
      const link = new URL(read().link!).pathname, led = await visit(link)
      assert.equal(led.to, `${site.at}/arriving/${d.id}?back=${port()}.${link.split('/')[2]}`)
      const word = await site.yes(d), back = await visit(`${link}?word=${word}&lang=vi`)
      assert.deepEqual([back.status, back.to], [303, link])
      return link
    },
    async again() {
      const { made } = fetching
      await fetching.close()
      fetching = Object.assign(new Fetching(s, { port, clock: CLOCK }), { made })
      fetching.resume()
      closing.push(() => fetching.close())
      return fetching
    },
  }
}
const nameOf = async (shelf: any, id: string) => JSON.parse(await shelf.character(id).state()).name
/** A project.json without what each save counts. */
const printed = (state: Buffer) => { const { revision, savedAt, ...rest } = JSON.parse(state.toString()); return JSON.stringify(rest) }
const seen = (text: string) => /name="seen" value="([^"]+)"/.exec(text)![1]
const words = (text: string) => text.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('a new project: its models, characters and notes are here as they were there, and the next look says it is online', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' })
  await save(site.s, id, { note: 'Sương sớm' }, ['Kiếm', glb('Kiếm', 5_000_000)])
  const shelf = shelfOf(studio.avatarRoot(id, site.s.root)), lan = await characters.createCharacter(shelf, { name: 'Lan' })
  await early.updateCharacter(shelf.character(lan), sample.models)
  const notes = notesStore(id, false, site.s.root), day = '2026-12-25T08:00:00.000Z', N = 'n20261225-080000-aaa', photo = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(500)])
  await notes.change((all) => void all.push({ id: N, created: day, updated: day, status: 'new', text: 'Tay cao', item: 'crane', itemName: 'Crane', history: [{ at: day, status: 'new' }] } as any))
  await notes.keepPicture(N, photo)

  const pc = await computer(site), { d, ticket } = site.ticket(id, { notes: true }), begun = await pc.api({ ticket })
  assert.deepEqual([begun.status, begun.json.state, begun.json.name, begun.json.account, new URL(begun.json.link).origin], [200, 'asked', 'Rừng', { name: 'An', email: AN.email }, pc.at()])
  // Neither a program nor the ticket alone brings anything.
  assert.equal((await pc.visit(new URL(begun.json.link).pathname, { headers: {} })).to, undefined)
  await site.yes(d)
  await new Promise((r) => setTimeout(r, 100))
  assert.deepEqual([pc.read().state, site.asked.filter((w) => w !== 'how')], ['asked', []])
  const link = await pc.through(d)
  await pc.is('done')
  const { project, into } = pc.read() as { project: string; into?: string }, here = await now(pc.s, project)
  assert.deepEqual([into, here.state.note, here.state.models.map((m) => m.label), d.state], [undefined, 'Sương sớm', ['Kiếm'], 'done'])
  assert.ok(await pc.s.files.has(objectOf(project, hash(glb('Kiếm', 5_000_000)))))
  const mine = shelfOf(studio.avatarRoot(project, pc.s.root))
  assert.deepEqual([await nameOf(mine, lan), printed(await mine.character(lan).state())], ['Lan', printed(await shelf.character(lan).state())])
  const came = notesStore(project, false, pc.s.root)
  assert.deepEqual([(await came.load()).map((n) => n.text), await came.picture(N)], [['Tay cao'], photo])
  // It is open at once, its name is free, and nothing of the way is left behind.
  assert.ok(existsSync(keyPath('read', project, pc.s.root)))
  assert.deepEqual((await pc.s.files.list(`projects/${project}/arriving`)).length, 0)
  assert.match(words((await pc.visit(link)).text), /Rừng đã ở trên máy này/)
  assert.equal(readdirSync(join(pc.s.root, 'sessions')).some((f) => f.endsWith('.json') && readFileSync(join(pc.s.root, 'sessions', f), 'utf8').includes('aaat_')), false)
  // Known to the way there as well: the same document, so nothing is new.
  remember(pc.s.root, AN)
  const look = await pc.sending.read(project)
  assert.deepEqual([look.online?.project, look.online?.changed], [id, false])
})

test('into the project it came from: the page says what changes, asks where both did, and one Undo takes it back', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' })
  await save(site.s, id, { note: 'Sáng', labels: { crane: 'Gác' } }, ['Kiếm', glb('Kiếm')])
  const pc = await computer(site), first = site.ticket(id)
  await pc.api({ ticket: first.ticket })
  await pc.through(first.d)
  await pc.is('done')
  const project = pc.read().project!, was = await now(pc.s, project)
  // There: the note, a new model, a name. Here: the same note, and another name.
  await save(site.s, id, { note: 'Trưa', labels: { crane: 'Người gác' } }, ['Cung', glb('Cung')])
  await save(pc.s, project, { note: 'Chiều', models: was.state.models.map((m) => ({ ...m, label: 'Kiếm dài' })) })

  const { d, ticket } = site.ticket(id)
  assert.deepEqual([(await pc.api({ ticket })).json.code, await mayEdit(pc.s, project)], ['AGENTS_LOOK_ONLY', 'look'])
  await editor(pc.s, await register(pc.s, project), { action: 'agents', may: 'edit' }, project)
  const begun = await pc.api({ ticket })
  assert.deepEqual([begun.json.state, begun.json.into], ['asked', project])
  const from = site.asked.length, link = await pc.through(d)
  await pc.is('compare')
  assert.equal(site.asked.slice(from).filter((w) => w === 'file').length, 2) // the document and the new model
  const page = (await pc.visit(link)).text
  assert.match(words(page), /Đưa thay đổi vào Rừng\?.*Tên của tài nguyên crane.*Người gác.*Những gì giữ nguyên như ở đây.*Trên tài khoản online.*Kiếm.*Cả hai bên đều đã đổi.*Từ tài khoản online.*Trưa.*Như đang có ở đây.*Chiều/)
  assert.match(words(page), /Model Cung mới/)
  // Nobody but this browser says yes: not without its cookie, not from another page, and not to something else.
  const yes = { do: 'yes', seen: seen(page), q0: 'here' }
  assert.equal((await pc.visit(link, { form: yes, jar: false })).status, 200)
  assert.equal((await pc.visit(link, { form: { ...yes, seen: 'x' } })).status, 200)
  assert.match(words((await pc.visit(link, { form: { do: 'yes', seen: yes.seen } })).text), /Còn một câu hỏi chưa trả lời/)
  assert.deepEqual([pc.read().state, (await now(pc.s, project)).revision], ['compare', was.revision + 1])
  assert.deepEqual((await pc.visit(link, { form: yes })).to, link)
  await pc.is('done')
  const then = await now(pc.s, project)
  assert.deepEqual([then.state.note, then.state.labels, then.state.models.map((m) => m.label), then.revision], ['Trưa', { crane: 'Người gác' }, ['Kiếm dài', 'Cung'], was.revision + 2])
  assert.match(words((await pc.visit(link)).text), /Các thay đổi đã vào dự án của bạn/)
  const last = await lastOf(pc.s, project, site.at, 'an')
  assert.deepEqual([last?.event, last?.there, last?.document], ['brought', { project: id }, d.list!.document.hash])
  // The next one to come has nothing new, and says so.
  const third = site.ticket(id)
  await pc.api({ ticket: third.ticket })
  const again = await pc.through(third.d)
  await pc.is('compare')
  const nothing = (await pc.visit(again)).text
  assert.match(words(nothing), /Không có gì đổi/)
  await pc.visit(again, { form: { do: 'yes', seen: seen(nothing) } })
  await pc.is('done')
  assert.deepEqual([pc.read().same, (await now(pc.s, project)).revision], [true, then.revision])
})

test('characters into a project that is here: one from there, one that both changed, one that was deleted there', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Xưởng' }), there = shelfOf(studio.avatarRoot(id, site.s.root))
  await save(site.s, id, { note: 'Ba nhân vật' })
  const [lan, mai, cuc] = [await characters.createCharacter(there, { name: 'Lan' }), await characters.createCharacter(there, { name: 'Mai' }), await characters.createCharacter(there, { name: 'Cúc' })]
  for (const c of [lan, mai, cuc]) await early.updateCharacter(there.character(c), sample.models)
  const pc = await computer(site), first = site.ticket(id)
  await pc.api({ ticket: first.ticket })
  await pc.through(first.d)
  await pc.is('done')
  const project = pc.read().project!, here = shelfOf(studio.avatarRoot(project, pc.s.root))
  await editor(pc.s, await register(pc.s, project), { action: 'agents', may: 'edit' }, project)
  await early.updateCharacter(there.character(lan), (p: any) => void (p.name = 'Lan mới'))
  await early.updateCharacter(there.character(mai), (p: any) => void (p.name = 'Mai trên mạng'))
  await early.updateCharacter(here.character(mai), (p: any) => void (p.name = 'Mai ở nhà'))
  await characters.trashCharacter(there, cuc)
  // The document is another too: its file is written between two rounds of the work, and the characters only once.
  await save(site.s, id, { note: 'Hai nhân vật' })

  const { d, ticket } = site.ticket(id), from = site.asked.length
  await pc.api({ ticket })
  const link = await pc.through(d)
  await pc.is('compare')
  // The document and two states: every other file stands here already, in the folders of the characters.
  assert.equal(site.asked.slice(from).filter((w) => w === 'file').length, 3)
  const page = (await pc.visit(link)).text
  assert.match(words(page), /Nhân vật Cúc bỏ đi, và Hoàn tác không lấy lại được.*Nhân vật Lan đã đổi, nay tên là “ ?Lan mới ?”.*Cả hai bên đều đã đổi.*Nhân vật Mai/)
  await pc.visit(link, { form: { do: 'yes', seen: seen(page), q0: 'here' } })
  await pc.is('done')
  const names = await Promise.all((await here.ids()).map((c: string) => nameOf(here, c)))
  assert.equal((await now(pc.s, project)).state.note, 'Hai nhân vật')
  assert.deepEqual([await nameOf(here, lan), await nameOf(here, mai), names.length, names.filter((n) => /^Mai ở nhà \(\d{4}-\d\d-\d\d\)$/.test(n)).length], ['Lan mới', 'Mai trên mạng', 3, 1])
  assert.equal(printed(await here.character(mai).state()), printed(await there.character(mai).state()))
  assert.equal((await pc.s.files.list(`projects/${project}/avatars/files`)).length, 0)
  // The index that the Studio's lists read knows them too.
  assert.deepEqual((await pc.s.all("select name from avatars where project=? and status<>'trashed' order by name", project)).map((r) => r.name), names.toSorted())
})

test('a broken line, a new start in the middle, and a save while the user reads', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' })
  await save(site.s, id, { note: 'Sáng' }, ['Kiếm', glb('Kiếm')])
  const pc = await computer(site), { d, ticket } = site.ticket(id)
  let cuts = 0
  site.wrong = (what) => (what === 'file' && cuts < 3 ? (cuts++, 'cut') : what === 'finish' && cuts < 5 ? (cuts++, 503) : undefined)
  await pc.api({ ticket })
  await pc.through(d)
  await pc.is('done')
  assert.deepEqual([cuts, d.state], [5, 'done'])

  const project = pc.read().project!
  await editor(pc.s, await register(pc.s, project), { action: 'agents', may: 'edit' }, project)
  await save(site.s, id, { note: 'Trưa' })
  const next = site.ticket(id)
  await pc.api({ ticket: next.ticket })
  const link = await pc.through(next.d)
  await pc.is('compare')
  const page = (await pc.visit(link)).text
  await save(pc.s, project, { note: 'Đêm' })
  assert.match(words((await pc.visit(link, { form: { do: 'yes', seen: seen(page) } })).text), /Có thứ vừa thay đổi/)
  const again = await pc.again()
  assert.equal(again.read().state, 'compare')
  assert.equal((await now(pc.s, project)).state.note, 'Đêm')
})

test('what is refused: another account, a ticket for sending, somebody else\'s link, and a no', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' })
  await save(site.s, id, { note: 'Sáng' }, ['Kiếm', glb('Kiếm', 100_000)])
  const pc = await computer(site)
  assert.equal((await pc.api({ ticket: 'aaat_x' })).json.code, 'SEND_TICKET')
  remember(pc.s.root, BINH)
  assert.equal((await pc.api({ ticket: site.ticket(id).ticket })).json.code, 'SEND_ACCOUNT')
  remember(pc.s.root, AN)
  const over = site.ticket(id)
  over.d.state = 'done'
  assert.equal((await pc.api({ ticket: over.ticket })).json.code, 'TICKET_USED')
  assert.equal((await pc.api({ ticket: site.ticket(id).ticket, into: 'nowhere' })).json.code, 'NOT_FOUND')

  // She says no there: this computer hears of it. A word that the site did not give opens nothing.
  const no = site.ticket(id)
  await pc.api({ ticket: no.ticket })
  const link = new URL(pc.read().link!).pathname
  await pc.visit(`${link}?word=${randomBytes(32).toString('base64url')}`)
  assert.equal(pc.read().state, 'asked')
  no.d.state = 'ended'
  await pc.is('ended')

  // Stopped here in the middle: nothing of it stays, and the site knows.
  const { d, ticket } = site.ticket(id), folders = () => readdirSync(join(pc.s.root, 'projects')).sort(), before = folders()
  let hold = true
  site.wrong = (what) => (what === 'file' && hold && site.asked.filter((w) => w === 'file').length > 1 ? 503 : undefined)
  await pc.api({ ticket })
  const own = await pc.through(d)
  await until(() => folders().length > before.length, 'no file came')
  await pc.visit(own, { form: { do: 'stop' } })
  hold = false
  assert.deepEqual([pc.read().state, d.state], ['ended', 'ended'])
  await until(() => !folders().some((f) => !before.includes(f) && readdirSync(join(pc.s.root, 'projects', f), { recursive: true, withFileTypes: true }).some((e) => e.isFile())), 'files stayed')
  assert.equal((await pc.s.all('select id from projects')).length, before.length || 1)
})

test('a ticket belongs to the first computer that shows it, and one that the user said yes to does not give way', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' })
  await save(site.s, id, { note: 'Sáng' }, ['Kiếm', glb('Kiếm', 100_000)])
  // Somebody else's project, agreed to in advance: with a link of their own, or with none.
  const pc = await computer(site), planted = site.ticket(id, { account: BINH })
  planted.d.link = 'f'.repeat(64)
  await site.yes(planted.d)
  assert.equal((await pc.api({ ticket: planted.ticket })).json.code, 'TICKET_USED')
  const early = site.ticket(id, { account: BINH })
  await site.yes(early.d)
  assert.deepEqual([(await pc.api({ ticket: early.ticket })).json.code, pc.read().state], ['TICKET_USED', 'none'])

  // The line breaks after the site has heard of the link: the same ticket still works.
  const { d, ticket } = site.ticket(id)
  let times = 0
  site.wrong = (what) => (what === 'how' && d.link && !times++ ? 'cut' : undefined)
  const first = await pc.api({ ticket })
  if (first.status !== 200) assert.equal((await pc.api({ ticket })).status, 200, JSON.stringify(first.json))
  assert.equal(d.link, hash(new URL(pc.read().link!).pathname.split('/')[2]))
  site.wrong = () => undefined

  // While its files come, another ticket does not take its place, whoever's it is.
  let hold = true
  site.wrong = (what) => (what === 'file' && hold ? 503 : undefined)
  await pc.through(d)
  assert.deepEqual([(await pc.api({ ticket: site.ticket(id, { account: BINH }).ticket })).json.code, pc.read().state], ['SEND_BUSY', 'coming'])
  // A program that ended while it wrote leaves no secret behind.
  writeFileSync(join(pc.s.root, 'sessions/fetching.json.0a.tmp'), JSON.stringify({ ticket }))
  await pc.again()
  assert.deepEqual(readdirSync(join(pc.s.root, 'sessions')).filter((f) => f.endsWith('.tmp')), [])
  hold = false
  await pc.is('done')

  // The word stays in no address, also at a link that is over or was never one.
  const gone = `/online/${randomBytes(16).toString('base64url')}`, led = await pc.visit(`${gone}?word=${randomBytes(32).toString('base64url')}&lang=vi`)
  assert.deepEqual([led.status, led.to, (await pc.visit(gone)).status], [303, gone, 200])
})

test('the page says whose project it is; and what is going into the store is not said to be stopped', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' })
  await save(site.s, id, { note: 'Sáng' })
  const pc = await computer(site), { d, ticket } = site.ticket(id), save1 = await now(pc.s, pc.draft)
  // Into a project that the agent named, from an account that nothing came from or went to so far.
  await editor(pc.s, await register(pc.s, pc.draft), { action: 'save', base: save1.revision, state: { ...save1.state, view: '', note: 'Của tôi' } }, pc.draft)
  await editor(pc.s, await register(pc.s, pc.draft), { action: 'agents', may: 'edit' }, pc.draft)
  assert.equal((await pc.api({ ticket, into: pc.draft })).json.into, pc.draft)
  const link = await pc.through(d)
  await pc.is('compare')
  const page = (await pc.visit(link)).text
  assert.match(words(page), /Đưa thay đổi vào Bản nháp\?.*Từ tài khoản An, a…@example\.com.*Chương trình yêu cầu.*chưa từng trao đổi gì/)
  // Yes, and a stop in the same moment: whichever came first is what the page says, and what is so.
  const [yes, stop] = await Promise.all([pc.visit(link, { form: { do: 'yes', seen: seen(page), q0: 'there' } }), pc.visit(link, { form: { do: 'stop' } })])
  assert.deepEqual([yes.status, stop.status], [303, 303])
  await until(() => ['done', 'ended'].includes(pc.read().state), () => JSON.stringify(pc.read()))
  const brought = (await pc.s.all("select 1 from audit_events where event='brought'")).length
  assert.deepEqual([pc.read().state, brought, d.state], brought ? ['done', 1, 'done'] : ['ended', 0, 'ended'])
})

/** A project with characters that came here before, and is another online since: its note, and the characters' names. */
async function apart(...names: string[]) {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' }), there = shelfOf(studio.avatarRoot(id, site.s.root))
  await save(site.s, id, { note: 'Sáng' })
  const ids: string[] = []
  for (const name of names) ids.push(await characters.createCharacter(there, { name }))
  ids.sort() // the order in which they are put in place
  for (const [i, c] of ids.entries()) {
    await early.updateCharacter(there.character(c), sample.models)
    await early.updateCharacter(there.character(c), (p: any) => void (p.name = names[i]))
  }
  const pc = await computer(site), first = site.ticket(id)
  await pc.api({ ticket: first.ticket })
  await pc.through(first.d)
  await pc.is('done')
  const project = pc.read().project!, here = shelfOf(studio.avatarRoot(project, pc.s.root))
  await editor(pc.s, await register(pc.s, project), { action: 'agents', may: 'edit' }, project)
  await save(site.s, id, { note: 'Tối' })
  for (const [i, c] of ids.entries()) await early.updateCharacter(there.character(c), (p: any) => void (p.name = names[i] + ' trên mạng'))
  const { d, ticket } = site.ticket(id)
  await pc.api({ ticket })
  const link = await pc.through(d)
  await pc.is('compare')
  return {
    site, pc, project, here, there, ids, d, link,
    yes: async (more: Record<string, string> = {}) => pc.visit(link, { form: { do: 'yes', seen: seen((await pc.visit(link)).text), ...more } }),
    /** Every name on the shelf here, and the project's note. */
    has: async () => [(await now(pc.s, project)).state.note, ...(await Promise.all((await here.ids()).map((c: string) => nameOf(here, c)))).sort()],
  }
}
/** In place of a function of every character's folder, until the test is over. */
function instead(shelf: any, name: string, of: (was: (...a: any[]) => Promise<any>) => (this: any, ...a: any[]) => Promise<any>) {
  const folder = Object.getPrototypeOf(shelf.character('c_00000000')), was = folder[name]
  folder[name] = of(was)
  const back = () => void (folder[name] = was)
  closing.push(back)
  return back
}

test('a character that an agent works on here is not written over: it waits until the request is over', async () => {
  const { pc, here, ids: [lan], yes, has } = await apart('Lan'), requests = requestStore(here)
  const { id } = await requests.create({ characterId: lan, kind: 'free', input: { text: 'x', request: 'x', instruction: 'x' }, project: (await readProject(here.character(lan))).project, name: 'Lan' })
  await requests.begin(id)
  await yes()
  await until(() => pc.read().why?.startsWith('An agent works on this character'), () => JSON.stringify(pc.read()))
  assert.deepEqual([pc.read().state, await has()], ['coming', ['Sáng', 'Lan']])
  await requests.fail(id, 'x')
  assert.ok((await requests.keptJobs()).has(lan))
  await pc.is('done')
  assert.deepEqual(await has(), ['Tối', 'Lan trên mạng'])
  // HU10: that job was not of the one that came.
  assert.deepEqual([(await requests.keptJobs()).has(lan), await here.character(lan).state('project.request.json')], [false, null])
})

test('what the workshop saves while it is put in place stays, and they are asked', async () => {
  const { pc, here, ids: [a, b], link, yes, has } = await apart('Lan', 'Mai')
  let saved = false
  const back = instead(here, 'held', (was) => async function (this: any, work) {
    if (!saved && this.id === a) {
      saved = true
      await characters.renameCharacter(here, b, 'Mai vừa lưu')
    }
    return was.call(this, work)
  })
  await yes()
  await until(() => saved && pc.read().state !== 'coming', () => JSON.stringify(pc.read()))
  back()
  assert.deepEqual([pc.read().state, await has()], ['compare', ['Sáng', 'Lan trên mạng', 'Mai vừa lưu']])
  assert.match(words((await pc.visit(link)).text), /bị dừng giữa chừng.*Mai/)
  await yes({ q0: 'here' })
  await pc.is('done')
  const day = new Date().toISOString().slice(0, 10)
  assert.deepEqual(await has(), ['Tối', 'Lan trên mạng', 'Mai trên mạng', `Mai vừa lưu (${day})`])
})

test('a full disk changes nothing; a try that breaks in the middle is said to be one, and goes on without another question', async () => {
  const { pc, here, ids: [a, b], link, yes, has } = await apart('Lan', 'Mai')
  await early.updateCharacter(here.character(a), (p: any) => void (p.name = 'Lan ở nhà'))
  const full = instead(here, 'take', () => async () => { throw Object.assign(Error('no space'), { code: 'ENOSPC' }) })
  const sealed = instead(here, 'keepState', (was) => async function (this: any, which, bytes) {
    if (this.id.startsWith('.new-') && bytes.includes('Mai')) throw Object.assign(Error('no space'), { code: 'ENOSPC' })
    return was.call(this, which, bytes)
  })
  await yes({ q0: 'here' })
  await pc.is('stopped')
  assert.deepEqual([await has(), readdirSync(here.dir).filter((f) => f.startsWith('.new-'))], [['Sáng', 'Lan ở nhà', 'Mai'], []])
  sealed()
  full()
  const broken = instead(here, 'keepState', (was) => async function (this: any, which, bytes) {
    if (this.id === b) throw Error('the disk is gone')
    return was.call(this, which, bytes)
  })
  await pc.api({})
  await until(() => pc.read().why?.includes('in the middle'), () => JSON.stringify(pc.read()))
  const day = new Date().toISOString().slice(0, 10), half = ['Sáng', 'Lan trên mạng', `Lan ở nhà (${day})`, 'Mai']
  assert.deepEqual([pc.read().state, await has()], ['stopped', half])
  broken()
  await pc.again() // also after a new start
  await pc.api({})
  await pc.is('done')
  assert.deepEqual(await has(), ['Tối', 'Lan trên mạng', `Lan ở nhà (${day})`, 'Mai trên mạng'])
  assert.match(words((await pc.visit(link)).text), /Các thay đổi đã vào dự án/)
})

test('a stop after a try that broke in the middle does not say that nothing was changed', async () => {
  const { pc, here, ids: [, b], link, yes } = await apart('Lan', 'Mai')
  const back = instead(here, 'keepState', (was) => async function (this: any, which, bytes) {
    if (this.id === b) throw Error('the disk is gone')
    return was.call(this, which, bytes)
  })
  await yes()
  await pc.is('stopped')
  back()
  await pc.visit(link, { form: { do: 'stop' } })
  assert.deepEqual([pc.read().state, pc.read().why], ['ended', 'You stopped it. Some characters or notes of it were put in already, and stay.'])
})

test('it is in the project: neither a new start before that was written down nor a silent site makes it another', async () => {
  const { site, pc, d, link, yes, has } = await apart('Lan'), file = join(pc.s.root, 'sessions', 'fetching.json')
  site.wrong = (what) => (what === 'finish' ? 'cut' : undefined)
  await yes()
  await until(() => JSON.parse(readFileSync(file, 'utf8')).state === 'placed', 'not placed')
  await (await pc.again()).close()
  const it = JSON.parse(readFileSync(file, 'utf8'))
  // As it was a moment earlier; and a No comes before the loop has looked.
  writeFileSync(file, JSON.stringify({ ...it, state: 'coming', yes: { ...it.yes, before: !it.yes.before } }))
  await pc.again()
  await pc.visit(link, { form: { do: 'stop' } })
  await until(() => JSON.parse(readFileSync(file, 'utf8')).state === 'placed', () => JSON.stringify(pc.read()))
  assert.deepEqual([await has(), d.state], [['Tối', 'Lan trên mạng'], 'agreed'])
  await (await pc.again()).close()
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), until: new Date(Date.now() - 2 * 3600_000).toISOString() }))
  await pc.again()
  await pc.is('done')
  assert.deepEqual((await pc.s.all("select 1 from audit_events where event='brought' and subject=?", d.id)).length, 1)
})

test('a model that they refused does not stay on the disk', async () => {
  const site = await new Site().open(), { id } = await insertProject(site.s, { name: 'Rừng' }), big = glb('Lớn', 3_000_000)
  await save(site.s, id, { note: 'Sáng' }, ['Lớn', big])
  const pc = await computer(site), { d, ticket } = site.ticket(id), at = objectOf(pc.draft, hash(big))
  await save(pc.s, pc.draft, { note: 'Của tôi' }, ['Nhỏ', glb('Nhỏ')])
  await editor(pc.s, await register(pc.s, pc.draft), { action: 'agents', may: 'edit' }, pc.draft)
  await pc.api({ ticket, into: pc.draft })
  const link = await pc.through(d)
  await pc.is('compare')
  assert.ok(await pc.s.files.has(at))
  await pc.visit(link, { form: { do: 'stop' } })
  await pc.is('ended')
  assert.deepEqual([await pc.s.files.has(at), await pc.s.files.has(objectOf(pc.draft, hash(glb('Nhỏ'))))], [false, true])
})
