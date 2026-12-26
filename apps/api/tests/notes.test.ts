import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempDisposableSync, readFileSync, readdirSync, utimesSync, writeFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { answerNote, joinNotes, newNote, notesStore, placeOf, saveNote, signed, type Note } from '../notes.ts'
import { rowNotes } from '../notes-rows.ts'
import { LocalStore } from '../local.ts'
import { sharedHome } from '../shared.ts'
import { localOnly, open } from './kept.ts'

const root = join(import.meta.dirname, '../../..')
const node = promisify(execFile)
const run = (home: string, ...args: string[]) => node(process.execPath, ['tools/studio-note.mjs', ...args], { cwd: root, env: { ...process.env, AAA_HOME: home, STUDIO: '', STUDIO_NOTES_DIR: '', AAA_PROJECT: '' } })
const cli = async (home: string, ...args: string[]) => (await run(home, ...args)).stdout.trim()
const P = ['--project', 'harbour']

test('a note says who wrote each entry; the Studio\'s own are the user\'s', () => {
  const items = [{ id: 'knight', name: 'Knight', clips: [{ name: 'slash', label: 'Slash', fps: 60 }] }, { id: 'ghost', name: 'Ghost', clips: [] }]
  assert.deepEqual(placeOf(items, { item: 'knight', clip: 'slash', frame: 24, fps: 30 }), { item: 'knight', itemName: 'Knight', clip: 'slash', clipName: 'Slash', frame: 24, fps: 60, t: 0.4 })
  assert.deepEqual(placeOf(items, { item: 'ghost', clip: 'any', frame: 30 }), { item: 'ghost', itemName: 'Ghost', clip: 'any', frame: 30, fps: 30, t: 1 }, 'a clip of an item that lists none')
  for (const at of [{ item: 'nobody' }, { item: 'knight', clip: 'none' }]) assert.equal(placeOf(items, at), undefined)
  const old = { id: 'n20261224-093000-k3f', created: '2026-12-24T09:30:00.000Z', updated: '', status: 'new', text: 'x', item: 'knight', itemName: 'Knight' } as Note
  assert.deepEqual(signed(answerNote(old, 'Helper', undefined, 'done so')).history.map((h) => [h.status, h.text, h.by]), [['new', undefined, 'user'], ['new', 'done so', 'Helper']])
  assert.equal(old.reply, 'done so')
})

test('programs that write at once lose nothing, and one that was stopped holds nobody up', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
  const store = notesStore('harbour', false, tmp.path)
  const dir = join(tmp.path, 'projects/harbour/annotations')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'notes.lock'), '')
  utimesSync(join(dir, 'notes.lock'), 1, 1)
  const place = placeOf([{ id: 'knight', name: 'Knight' }], { item: 'knight' })!
  await store.change((all) => all.push(newNote(place, 'the first', 'me', all)))
  const write = `import { newNote, notesStore } from ${JSON.stringify(join(root, 'apps/api/notes.ts'))}
    const s = notesStore('harbour', false, ${JSON.stringify(tmp.path)})
    for (let i = 0; i < 25; i++) await s.change((all) => all.push(newNote({ item: 'knight', itemName: 'Knight' }, 'x', 'p', all)))`
  await Promise.all(Array.from({ length: 4 }, () => node(process.execPath, ['--input-type=module', '-e', write])))
  assert.equal((await store.load()).length, 101)
  assert.deepEqual(readdirSync(dir).sort(), ['notes.json', 'notes.md', 'shots'])
})

test('the command line lists, adds and answers in English, in the store or through a running Studio', localOnly, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-note-cli-'))
  const none = await run(tmp.path, 'list', ...P)
  assert.equal(none.stdout, '')
  assert.ok(none.stderr.includes('harbour in ' + join(tmp.path, 'projects/harbour/annotations')) && none.stderr.includes('no notes'), none.stderr)
  const id = await cli(tmp.path, 'add', 'keeper', 'The left foot slides', '--clip', 'idle', '--frame', '30', '--by', 'Helper', ...P)
  assert.match(await cli(tmp.path, 'list', 'new', ...P), new RegExp(`^${id}  \\[New\\]  Harbour keeper · idle · frame 30 · [-\\d]{10} [:\\d]{5} UTC\n    The left foot slides$`))
  assert.equal(await cli(tmp.path, 'set', id, 'fixed', 'held', 'still', ...P), `${id} -> Fixed, waiting for you`)
  assert.match(await cli(tmp.path, 'list', 'fixed', ...P), /The left foot slides\n    Answer: held still$/)
  const file = join(tmp.path, 'projects/harbour/annotations/notes')
  const [note] = JSON.parse(readFileSync(file + '.json', 'utf8'))
  assert.deepEqual([note.fps, note.t, note.reply, note.history.map((h: any) => [h.status, h.by])], [60, 0.5, 'held still', [['new', 'Helper'], ['fixed', 'agent']]])
  assert.match(readFileSync(file + '.md', 'utf8'), new RegExp(`### ${id} · Fixed, waiting for you\n\nThe left foot slides\n\n- Where: Idle \\(clip \`idle\`\\) · 0.50 s · frame 30 \\(60 fps\\)`))
  await Promise.all([['add', 'nobody', 'x'], ['add', 'keeper', 'x', '--clip', 'none'], ['add', 'keeper'], ['add', 'keeper', 'x', '--frame', '3'], ['set', id, 'closed'], ['set', 'n20261224-093000-zzz', 'fixed'], ['list', 'closed'], ['remove', id]]
    .map((wrong) => assert.rejects(cli(tmp.path, ...wrong, ...P), /studio-note: /, wrong.join(' '))))

  // A Studio with another store: the notes are its own.
  const theirs: Note[] = []
  const studio = createServer(async (req, res) => {
    assert.equal(req.url, '/__studio/projects/harbour/notes')
    let body = ''
    for await (const part of req) body += part
    if (req.method === 'POST') {
      const { note } = JSON.parse(body)
      const at = theirs.findIndex((n) => n.id === note.id)
      theirs.splice(at < 0 ? theirs.length : at, 1, note)
    }
    res.end(JSON.stringify(req.method === 'POST' ? theirs.at(-1) : theirs))
  })
  await new Promise<void>((ok) => studio.listen(0, '127.0.0.1', ok))
  try {
    const at = ['--at', 'http://127.0.0.1:' + (studio.address() as { port: number }).port, ...P]
    const other = join(tmp.path, 'empty')
    const there = await cli(other, 'add', 'crane', 'Too fast', ...at)
    await cli(other, 'set', there, 'working', ...at)
    const list = await run(other, 'list', ...at)
    assert.match(list.stdout, /\[Being fixed\] {2}Quay crane/)
    assert.ok(list.stderr.includes('in the Studio at ' + at[1]), list.stderr)
    assert.ok(theirs.length === 1 && !existsSync(other))
  } finally {
    studio.close()
  }
  await assert.rejects(cli(tmp.path, 'list', '--at', 'https://example.com', ...P), /only a Studio on this computer/)
})

test('two notes of the same second never have the same name', () => {
  const all: Note[] = []
  for (let i = 0; i < 1000; i++) all.push(newNote({ item: 'knight', itemName: 'Knight' }, 'x', 'p', all))
  assert.equal(new Set(all.map((n) => n.id)).size, 1000) // of 4096 names in a second
})

test('the notes of a project on either store: many at once are all kept, a picture has its name in the note', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
  const s = await open(join(tmp.path, 'home'))
  try {
    const notes = s instanceof LocalStore ? notesStore('p-one', false, s.root) : rowNotes(s, 'p-one')
    const other = s instanceof LocalStore ? notesStore('p-two', false, s.root) : rowNotes(s, 'p-two')
    assert.deepEqual([await notes.load(), await notes.picture('n20261224-093000-k3f')], [[], undefined])
    const place = { item: 'knight', itemName: 'Knight' }
    const written = await Promise.all(Array.from({ length: 12 }, (_, i) => notes.change((all) => (all.push(newNote(place, 'số ' + i, 'user', all)), all.at(-1)!))))
    assert.deepEqual((await notes.load()).map((n) => n.text).sort(), written.map((n) => n.text).sort())
    const [first, second] = await notes.load(), jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])
    const shot = await notes.keepPicture(first.id, jpeg)
    await Promise.all([
      notes.change((all) => void Object.assign(all.find((n) => n.id === first.id)!, { shot })),
      notes.change((all) => void all.splice(0, all.length, ...all.map((n) => (n.id === first.id ? answerNote(n, 'Helper', 'fixed', 'xong') : n)))),
      notes.change((all) => void all.splice(all.findIndex((n) => n.id === second.id), 1)),
    ])
    const now = await notes.load()
    assert.deepEqual([now.length, now[0].id, now[0].status, now[0].shot, now[0].history?.at(-1)?.text], [11, first.id, 'fixed', `shots/${first.id}.jpg`, 'xong'])
    assert.deepEqual([await notes.picture(first.id), await notes.picture(now[1].id), await notes.picture('../notes')], [jpeg, undefined, undefined])
    await assert.rejects(notes.change((all) => { all.length = 0; throw Error('stopped') }), /stopped/)
    assert.deepEqual([(await notes.load()).length, await other.load(), await other.picture(first.id)], [11, [], undefined])
  } finally {
    await s.close()
  }
})

test('two copies of a note are joined in the order of each, by whatever clocks they were written, and once more changes nothing', () => {
  const day = '2026-12-24T', at = (h: number) => `${day}${String(h).padStart(2, '0')}:00:00.000Z`
  const copy = (updated: number, ...entries: [number, string][]) => ({ id: 'n20261224-093000-k3f', created: at(8), updated: at(updated), status: 'new', text: 'x', item: 'knight', itemName: 'Knight', history: entries.map(([h, text]) => ({ at: at(h), status: text === 'new' ? 'new' : 'working', text: text === 'new' ? undefined : text, by: text === 'new' ? undefined : 'Helper' })) }) as Note
  const said = (n: Note) => n.history!.map((e) => e.text ?? e.status).join(' ')
  for (const [a, b, both] of [
    [copy(12, [8, 'new'], [10, 'a'], [12, 'd']), copy(13, [8, 'new'], [11, 'b'], [13, 'e']), 'new a b d e'],
    // The page that wrote it was hours ahead: what came after it says that it came before.
    [copy(9, [12, 'new'], [9, 'a']), copy(10, [12, 'new'], [10, 'b']), 'new a b'],
    [copy(9, [8, 'new'], [20, 'a'], [15, 'b']), copy(16, [8, 'new'], [15, 'b'], [16, 'c']), 'new a b c'],
  ] as [Note, Note, string][]) {
    const joined = joinNotes(a, b)
    assert.deepEqual([said(joined), joined.reply], [both, both.split(' ').at(-1)])
    for (const again of [a, b, joined]) assert.equal(JSON.stringify(joinNotes(joined, again).history), JSON.stringify(joined.history))
  }
})

// ---- What a page sends is its own copy, which may be older than the stored one ----

/** What the page does with its copy when the user presses (setStatus() in apps/studio/notes.ts); `ahead`: its clock, in ms. */
function press(copy: Note, status: Note['status'], words = '', ahead = 0): Note {
  const at = new Date(Date.now() + ahead).toISOString()
  return { ...copy, status, text: words ? `${copy.text}\n\n(${at.slice(0, 10)}) ${words}` : copy.text, history: [...(copy.history ?? []), { at, status, text: words || undefined }] }
}
const told = (n: Note) => n.history!.map((h) => (h.by ? `${h.by}: ` : '') + h.status + (h.text ? ` "${h.text}"` : ''))
const HOUR = 3600_000
/** A note with one answer, stored; `page()` is a copy as a window holds it, `send` what the route does with one. */
async function noted(dir: string, ahead = 0) {
  const s = await open(join(dir, 'home')), notes = s instanceof LocalStore ? notesStore('p-one', false, s.root) : rowNotes(s, 'p-one'), at = new Date(Date.now() + ahead).toISOString()
  const send = (from: Note, of: Pick<typeof notes, 'change'> = notes) => of.change((all) => (all[0] = saveNote(all[0], from)))
  const answer = (text: string) => notes.change((all) => structuredClone(answerNote(all[0], 'Helper', 'fixed', text)))
  await notes.change((all) => void all.push({ id: 'n20261224-093000-k3f', created: at, updated: at, status: 'new', text: 'The wrist bends too far', item: 'knight', itemName: 'Knight', shot: 'shots/n20261224-093000-k3f.jpg', history: [{ at, status: 'new' }] }))
  await answer('bent less')
  return { s, notes, send, answer, page: async () => structuredClone((await notes.load())[0]) }
}

test('an agent answers while a page holds the older copy, and the user presses "Not yet": every entry stays, the state is the one pressed', async (t) => {
  // The page's clock: right, an hour late, an hour early. The agent's is the server's.
  for (const ahead of [0, -HOUR, HOUR]) await t.test(`the page's clock is ${ahead / HOUR} h off`, async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
    const it = await noted(tmp.path, ahead)
    try {
      const page = await it.page()
      await it.answer('bent less, and later')
      const four = ['new', 'Helper: fixed "bent less"', 'Helper: fixed "bent less, and later"', 'reopened "still too far"']
      const back = await it.send(press(page, 'reopened', 'still too far', ahead)), [stored] = await it.notes.load()
      assert.deepEqual(told(stored), four)
      assert.deepEqual([stored.status, stored.reply, stored.shot], ['reopened', 'bent less, and later', page.shot])
      assert.match(stored.text, /^The wrist bends too far\n\n\([-\d]{10}\) still too far$/)
      assert.deepEqual(JSON.parse(JSON.stringify(back)), JSON.parse(JSON.stringify(stored)), 'the page is told what is stored')
      // On to the next one, and to another Studio: the order and the state stay what they are.
      await it.answer('held')
      const last = await it.send(press(structuredClone(back), 'done', '', ahead))
      assert.deepEqual(told(last), [...four, 'Helper: fixed "held"', 'done'])
      for (const joined of [joinNotes(page, last), joinNotes(last, page), joinNotes(last, structuredClone(last))]) assert.deepEqual([told(joined), joined.status], [told(last), 'done'])
    } finally {
      await it.s.close()
    }
  })
  await t.test('two windows with the same older copy: the words of both stay, in the note too', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
    const it = await noted(tmp.path)
    try {
      const one = await it.page(), two = await it.page()
      await it.answer('bent less, and later')
      await it.send(press(one, 'reopened', 'the left one too'))
      const n = await it.send(press(two, 'reopened', 'only at the end', -HOUR))
      assert.deepEqual(told(n).slice(2), ['Helper: fixed "bent less, and later"', 'reopened "the left one too"', 'reopened "only at the end"'])
      assert.deepEqual(n.text.split('\n\n').map((p) => p.replace(/^\([-\d]{10}\) /, '')), ['The wrist bends too far', 'the left one too', 'only at the end'])
      // OK in a window that knows neither.
      const done = await it.send(press(two, 'done'))
      assert.deepEqual([done.status, done.text, done.history!.length, done.reply], ['done', n.text, 6, 'bent less, and later'])
    } finally {
      await it.s.close()
    }
  })
  await t.test('the same card sent again, its first answer lost: one entry, the newer words', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
    const it = await noted(tmp.path)
    try {
      const first = await it.page()
      const again = await it.send({ ...first, status: 'new', text: 'The wrist bends too far, and the elbow', history: first.history!.slice(0, 1), reply: undefined })
      assert.deepEqual([told(again), again.status, again.text, again.reply], [told(first), 'fixed', 'The wrist bends too far, and the elbow', 'bent less'])
    } finally {
      await it.s.close()
    }
  })
  await t.test('somebody the project is shared with writes under their own name, and nobody else\'s word becomes theirs', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
    // The page of the owner is an hour ahead: what the agent said after it is earlier by the clock.
    const it = await noted(tmp.path, HOUR)
    try {
      const guest = sharedHome({ notes: () => it.notes } as unknown as Parameters<typeof sharedHome>[0], { project: 'p-one', by: 'Bình', everyModel: true }).notes('p-one', false)
      const page = await it.page(), five = ['new', 'Helper: fixed "bent less"', 'Helper: fixed "bent less, and later"', 'Bình: reopened "still too far"', 'Bình: reopened "and stiff"']
      await it.answer('bent less, and later')
      await it.send(press(page, 'reopened', 'still too far'), guest)
      const n = await it.page()
      assert.deepEqual([told(n), n.reply], [five.slice(0, 4), 'bent less, and later'])
      const forged = press(n, 'reopened', 'and stiff')
      Object.assign(forged.history![0], { by: 'Somebody' })
      Object.assign(forged.history![4], { by: 'Helper' })
      await it.send(forged, guest)
      assert.deepEqual(told(await it.page()), five)
      await it.answer('softer')
      await it.send(press(await it.page(), 'reopened', 'the left one too'), guest)
      const ok = await it.send(press(await it.page(), 'done'))
      assert.equal(ok.reply, 'softer', 'what a member wrote became the answer')
    } finally {
      await it.s.close()
    }
  })
})
