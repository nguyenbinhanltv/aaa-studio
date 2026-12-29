import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempDisposableSync, readFileSync, readdirSync, utimesSync, writeFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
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
  const write = `import { newNote, notesStore } from ${JSON.stringify(new URL('../notes.ts', import.meta.url).href)}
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

test('two copies of a note are joined in the order of time, equal times in one fixed order, and once more changes nothing', () => {
  const day = '2026-12-24T', at = (h: number) => `${day}${String(h).padStart(2, '0')}:00:00.000Z`
  const copy = (updated: number, ...entries: [number, string][]) => ({ id: 'n20261224-093000-k3f', created: at(8), updated: at(updated), status: 'new', text: 'x', item: 'knight', itemName: 'Knight', history: entries.map(([h, text]) => ({ at: at(h), status: text === 'new' ? 'new' : 'working', text: text === 'new' ? undefined : text, by: text === 'new' ? undefined : 'Helper' })) }) as Note
  const said = (n: Note) => n.history!.map((e) => e.text ?? e.status).join(' ')
  for (const [a, b, both] of [
    [copy(12, [8, 'new'], [10, 'a'], [12, 'd']), copy(13, [8, 'new'], [11, 'b'], [13, 'e']), 'new a b d e'],
    [copy(9, [8, 'new'], [9, 'b']), copy(9, [8, 'new'], [9, 'a']), 'new a b'],
    [copy(8, [8, 'new'], [8, 'b']), copy(8, [8, 'new'], [8, 'a']), 'new a b'],
  ] as [Note, Note, string][]) {
    const joined = joinNotes(a, b)
    assert.deepEqual([said(joined), said(joinNotes(b, a)), joined.reply], [both, both, both.split(' ').at(-1)])
    for (const again of [a, b, joined]) assert.equal(JSON.stringify(joinNotes(joined, again).history), JSON.stringify(joined.history))
  }
  // Three copies changed at one time: the words are the same ones wherever they meet.
  const [a, b, c] = ['at home', 'on the way', 'online'].map((text) => ({ ...copy(9, [8, 'new']), text }))
  assert.deepEqual([joinNotes(joinNotes(a, b), c).text, joinNotes(c, joinNotes(b, a)).text, joinNotes(b, joinNotes(a, c)).text], Array(3).fill('online'))
})

// ---- What a page sends is its own copy, which may be older than the stored one ----

/** What the page does with its copy when the user presses (setStatus() and put() in apps/studio/notes.ts); `ahead`: its clock, in ms. */
function press(copy: Note, status: Note['status'], words = '', ahead = 0): Note {
  const at = new Date(Date.now() + ahead).toISOString()
  return { ...copy, updated: at, status, text: words ? `${copy.text}\n\n(${at.slice(0, 10)}) ${words}` : copy.text, history: [...(copy.history ?? []), { at, status, text: words || undefined }] }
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
  await t.test('one save that arrives twice, as a browser does it when the connection breaks: one entry, and the words once', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
    const it = await noted(tmp.path, HOUR)
    try {
      const page = await it.page(), save = press(page, 'reopened', 'still too far')
      const first = await it.send(structuredClone(save))
      assert.deepEqual(await it.send(structuredClone(save)), first)
      await it.answer('held')
      const after = await it.send(structuredClone(save))
      assert.deepEqual([told(after).slice(2), after.status, after.reply, after.text], [['reopened "still too far"', 'Helper: fixed "held"'], 'fixed', 'held', first.text])
      // The same words again by somebody who has seen the answer are new ones, and so is a press that another one was undone with.
      const more = await it.send(press(after, 'reopened', 'still too far')), window = structuredClone(more)
      assert.deepEqual([told(more).at(-1), more.history!.length], ['reopened "still too far"', 5])
      const again = await it.send(press(await it.send(press(structuredClone(more), 'done')), 'reopened', 'no'))
      const done = await it.send(press(window, 'done'))
      assert.deepEqual([again.history!.length, done.history!.length, done.status], [7, 8, 'done'])
    } finally {
      await it.s.close()
    }
  })
  await t.test('"Not yet" without words in two windows, with an answer between them: both count, and each only once, whatever the clock of the page says', async () => {
    for (const off of [-HOUR, -2000, 0, 2000, HOUR]) {
      using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
      const it = await noted(tmp.path, off)
      try {
        const one = press(await it.page(), 'reopened', '', off)
        await sleep(5)
        const two = press(await it.page(), 'reopened', '', off)
        await sleep(5)
        await it.send(structuredClone(one))
        await it.answer('held')
        const twice = await it.send(structuredClone(one))
        assert.deepEqual([told(twice).slice(2), twice.status], [['reopened', 'Helper: fixed "held"'], 'fixed'], off + ' ms: the first press came again')
        const n = await it.send(structuredClone(two))
        assert.deepEqual([told(n).slice(2), n.status, n.reply], [['reopened', 'Helper: fixed "held"', 'reopened'], 'reopened', 'held'], off + ' ms: the second press')
      } finally {
        await it.s.close()
      }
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
      assert.equal(joinNotes(n, structuredClone(ok)).reply, 'softer', 'what a member wrote became the answer in a delivery')
      // A note that another program wrote without a history: its beginning is nobody's.
      await it.notes.change((all) => void delete all[0].history)
      const bare = await it.page()
      assert.deepEqual(told(await it.send(press({ ...bare, history: [{ at: bare.created, status: 'new' }] }, 'reopened', 'still'), guest)), ['new', 'Bình: reopened "still"'])
    } finally {
      await it.s.close()
    }
  })
  await t.test('a state that comes without an entry is kept, unless the copy is older than what is stored', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
    const it = await noted(tmp.path)
    try {
      const { updated, ...page } = await it.page(), set = { status: 'working', reply: 'at it' } as const
      const state = async (from: object) => ((n) => [n.status, n.reply, n.history!.length])(await it.send(from as Note))
      assert.deepEqual(await state({ ...page, ...set }), ['working', 'at it', 2], 'a copy that does not say when it was changed')
      const longer = await it.notes.change((all) => (all[0].text += '\n\n(2026-12-24) the left one too'))
      assert.deepEqual(await state({ ...page, updated, status: 'new', reply: 'no' }), ['working', 'at it', 2], 'a copy from before that')
      assert.equal((await it.page()).text, longer, 'a copy from before that took the words away that came since')
      assert.deepEqual(await state({ ...(await it.page()), status: 'fixed', reply: 'held' }), ['fixed', 'held', 2], 'the copy that is stored')
      await it.answer('held better')
      assert.deepEqual(await state({ ...page, updated: new Date(Date.now() + HOUR).toISOString(), ...set }), ['fixed', 'held better', 3], 'a copy without the last answer, by a clock that is ahead')
    } finally {
      await it.s.close()
    }
  })
  await t.test('a note that a clock hours ahead wrote on: what is saved now is later than that', async () => {
    using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
    const it = await noted(tmp.path)
    try {
      const page = await it.page()
      const ahead = await it.notes.change((all) => structuredClone(Object.assign(all[0], { updated: new Date(Date.now() + HOUR).toISOString() })))
      const saved = await it.send(press(page, 'reopened', 'the left one too')), answered = await it.answer('both')
      assert.deepEqual([saved.updated > ahead.updated, answered.updated > saved.updated, joinNotes(answered, ahead).text], [true, true, saved.text])
    } finally {
      await it.s.close()
    }
  })
})

// ---- Two Studios write on one note, each by its own clock ----

/** Numbers from 0 to 1, the same ones each time (mulberry32). */
const numbers = (seed: number) => () => {
  let n = Math.imul((seed = (seed + 0x6d2b79f5) | 0) ^ (seed >>> 15), 1 | seed)
  n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n
  return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32
}
/** How far a clock is off, in ms: that of the computer at home, and those of the pages. The server's is right. */
const CLOCKS: Record<string, { home?: (next: () => number) => number; page?: number }> = {
  'every clock is right': {},
  'home is an hour behind': { home: () => -HOUR },
  'home is an hour ahead': { home: () => HOUR },
  'the pages are an hour ahead': { page: HOUR },
  'the pages are an hour behind': { page: -HOUR },
  'home is behind and the pages are ahead': { home: () => -HOUR, page: HOUR },
  'home is set forward and back': { home: (next) => Math.round((next() - 0.5) * 2 * HOUR), page: 0 },
}

// NOTE_STORIES=5000: more of them of each kind.
test('two Studios write on one note, and end the same after a delivery each way, whatever their clocks say', (t) => {
  t.mock.timers.enable({ apis: ['Date'] })
  const next = numbers(20261226), one = (n: number) => Math.floor(next() * n), copy = (n: Note): Note => JSON.parse(JSON.stringify(n))
  const entries = (n: Note) => n.history!.map((e) => JSON.stringify([e.at, e.status, e.text, e.by]))
  for (const [kind, off] of Object.entries(CLOCKS)) for (let story = 0; story < Number(process.env.NOTE_STORIES ?? 150); story++) {
    const which = `${kind}, story ${story}`
    let now = Date.parse('2026-12-24T08:00:00.000Z'), written = 1
    const clock = (ms = 0) => (t.mock.timers.setTime(now + ms), new Date().toISOString())
    const at = clock(off.page), born: Note = { id: 'n20261224-093000-k3f', created: at, updated: at, status: 'new', text: 'x', item: 'knight', itemName: 'Knight', history: [{ at, status: 'new' }] }
    /** The note at home and online, and what two windows of each hold of it. */
    const kept = [copy(born), copy(born)], windows = [born, born, born, born].map(copy)
    const here = (side: number) => clock(side ? 0 : off.home?.(next))
    const pressed = (side: number, held: Note) => {
      const status = one(2) ? 'reopened' : 'done', was = kept[side]
      clock()
      const page = copy(press(held, status, 'words ' + written++, off.page))
      here(side)
      kept[side] = copy(saveNote(was, page))
      assert.deepEqual([entries(kept[side]).slice(0, -1), kept[side].status, kept[side].updated > was.updated], [entries(was), status, true], which + ': a save')
      if (one(2)) assert.deepEqual({ ...copy(saveNote(copy(kept[side]), copy(page))), updated: kept[side].updated }, kept[side], which + ': the same save again')
      return status
    }
    const deliver = (from: number, to: number) => {
      const all = new Set([kept[to], kept[from]].flatMap(entries)), joined = copy(joinNotes(kept[to], kept[from]))
      for (const n of [kept[to], kept[from]]) assert.deepEqual(entries(joined).filter((e) => entries(n).includes(e)), entries(n), which + ': the order of a copy')
      assert.deepEqual([joined.history!.length, joined.status], [all.size, joined.history!.at(-1)!.status], which + ': a delivery')
      kept[to] = joined
    }
    const bothWays = () => {
      deliver(0, 1)
      deliver(1, 0)
      assert.deepEqual(kept[0], kept[1], which + ': the two at the end')
      assert.equal(kept[0].history!.length, written, which + ': every entry')
    }
    for (let steps = 3 + one(12); steps--; ) {
      now += [0, 1, 1000, 20 * 60_000][one(4)]
      const side = one(2), window = side * 2 + one(2), what = one(6)
      if (what < 2) pressed(side, windows[window])
      else if (what === 2) windows[window] = copy(kept[side])
      else if (what === 3) deliver(side, 1 - side)
      else here(side), (kept[side] = copy(answerNote(kept[side], 'Helper', one(2) ? 'fixed' : 'working', 'answer ' + written++)))
    }
    bothWays()
    // Who has seen all of it says the last word, on both sides.
    const side = one(2), status = pressed(side, copy(kept[side]))
    bothWays()
    assert.equal(kept[0].status, status, which + ': the last word')
  }
})
