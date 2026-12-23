import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempDisposableSync, readFileSync, readdirSync, utimesSync, writeFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { answerNote, newNote, notesStore, placeOf, signed, type Note } from '../notes.ts'

const root = join(import.meta.dirname, '../../..')
const node = promisify(execFile)
const run = (home: string, ...args: string[]) => node(process.execPath, ['tools/studio-note.mjs', ...args], { cwd: root, env: { ...process.env, AAA_HOME: home, STUDIO: '', STUDIO_NOTES_DIR: '', AAA_PROJECT: '' } })
const cli = async (home: string, ...args: string[]) => (await run(home, ...args)).stdout.trim()
const P = ['--project', 'studio-demo']

test('a note says who wrote each entry; the Studio\'s own are the user\'s', () => {
  const items = [{ id: 'knight', name: 'Knight', clips: [{ name: 'slash', label: 'Slash', fps: 60 }] }, { id: 'ghost', name: 'Ghost', clips: [] }]
  assert.deepEqual(placeOf(items, { item: 'knight', clip: 'slash', frame: 24, fps: 30 }), { item: 'knight', itemName: 'Knight', clip: 'slash', clipName: 'Slash', frame: 24, fps: 60, t: 0.4 })
  assert.deepEqual(placeOf(items, { item: 'ghost', clip: 'any', frame: 30 }), { item: 'ghost', itemName: 'Ghost', clip: 'any', frame: 30, fps: 30, t: 1 }, 'a clip of an item that lists none')
  for (const at of [{ item: 'nobody' }, { item: 'knight', clip: 'none' }]) assert.equal(placeOf(items, at), undefined)
  const old = { id: 'n20261224-093000-k3f', created: '2026-12-24T09:30:00.000Z', updated: '', status: 'new', text: 'x', item: 'knight', itemName: 'Knight' } as Note
  assert.deepEqual(signed(answerNote(old, 'Helper', undefined, 'done so')).history.map((h) => [h.status, h.text, h.by]), [['new', undefined, 'user'], ['new', 'done so', 'Helper']])
  assert.equal(old.reply, 'done so')
})

test('programs that write at once lose nothing, and one that was stopped holds nobody up', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-notes-'))
  const store = notesStore('studio-demo', false, tmp.path)
  const dir = join(tmp.path, 'projects/studio-demo/annotations')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'notes.lock'), '')
  utimesSync(join(dir, 'notes.lock'), 1, 1)
  const place = placeOf([{ id: 'knight', name: 'Knight' }], { item: 'knight' })!
  store.change((all) => all.push(newNote(place, 'the first', 'me')))
  const write = `import { newNote, notesStore } from ${JSON.stringify(join(root, 'apps/api/notes.ts'))}
    const s = notesStore('studio-demo', false, ${JSON.stringify(tmp.path)})
    for (let i = 0; i < 25; i++) s.change((all) => all.push(newNote({ item: 'knight', itemName: 'Knight' }, 'x', 'p')))`
  await Promise.all(Array.from({ length: 4 }, () => node(process.execPath, ['--input-type=module', '-e', write])))
  assert.equal(store.load().length, 101)
  assert.deepEqual(readdirSync(dir).sort(), ['notes.json', 'notes.md', 'shots'])
})

test('the command line lists, adds and answers in English, in the store or through a running Studio', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-note-cli-'))
  const none = await run(tmp.path, 'list', ...P)
  assert.equal(none.stdout, '')
  assert.ok(none.stderr.includes('studio-demo in ' + join(tmp.path, 'projects/studio-demo/annotations')) && none.stderr.includes('no notes'), none.stderr)
  const id = await cli(tmp.path, 'add', 'hiyuki', 'The left foot slides', '--clip', 'idle', '--frame', '30', '--by', 'Helper', ...P)
  assert.match(await cli(tmp.path, 'list', 'new', ...P), new RegExp(`^${id}  \\[New\\]  HIYUKI · idle · frame 30 · [-\\d]{10} [:\\d]{5} UTC\n    The left foot slides$`))
  assert.equal(await cli(tmp.path, 'set', id, 'fixed', 'held', 'still', ...P), `${id} -> Fixed, waiting for you`)
  assert.match(await cli(tmp.path, 'list', 'fixed', ...P), /The left foot slides\n    Answer: held still$/)
  const file = join(tmp.path, 'projects/studio-demo/annotations/notes')
  const [note] = JSON.parse(readFileSync(file + '.json', 'utf8'))
  assert.deepEqual([note.fps, note.t, note.reply, note.history.map((h: any) => [h.status, h.by])], [60, 0.5, 'held still', [['new', 'Helper'], ['fixed', 'agent']]])
  assert.match(readFileSync(file + '.md', 'utf8'), new RegExp(`### ${id} · Fixed, waiting for you\n\nThe left foot slides\n\n- Where: Idle \\(clip \`idle\`\\) · 0.50 s · frame 30 \\(60 fps\\)`))
  await Promise.all([['add', 'nobody', 'x'], ['add', 'hiyuki', 'x', '--clip', 'none'], ['add', 'hiyuki'], ['add', 'hiyuki', 'x', '--frame', '3'], ['set', id, 'closed'], ['set', 'n20261224-093000-zzz', 'fixed'], ['list', 'closed'], ['remove', id]]
    .map((wrong) => assert.rejects(cli(tmp.path, ...wrong, ...P), /studio-note: /, wrong.join(' '))))

  // A Studio with another store: the notes are its own.
  const theirs: Note[] = []
  const studio = createServer(async (req, res) => {
    assert.equal(req.url, '/__studio/projects/studio-demo/notes')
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
    const there = await cli(other, 'add', 'tacet', 'Too fast', ...at)
    await cli(other, 'set', there, 'working', ...at)
    const list = await run(other, 'list', ...at)
    assert.match(list.stdout, /\[Being fixed\] {2}Tacet Construct/)
    assert.ok(list.stderr.includes('in the Studio at ' + at[1]), list.stderr)
    assert.ok(theirs.length === 1 && !existsSync(other))
  } finally {
    studio.close()
  }
  await assert.rejects(cli(tmp.path, 'list', '--at', 'https://example.com', ...P), /only a Studio on this computer/)
})
