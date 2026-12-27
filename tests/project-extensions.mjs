// Document extensions (docs/architecture/local.md#document-extensions): the working document keeps each tool's data as a
// part with an id, a version, a validator, a limit and its own upgrade. Runs in Node against the editor's store and the
// Studio's registry (apps/studio/project/extensions.ts imports nothing); it needs no build or browser.
//   node tests/project-extensions.mjs      on harbour (tests/lib/harbour.mjs)
// Proves: a format 1 document opens and saves byte for byte; a part whose tool is gone is kept exactly and comes back
// when the tool returns (at its version or upgraded); an unknown part survives every save, an old client's included; a
// too-large or invalid part is refused with a Vietnamese message and the rest is saved or left whole; a reset backs the
// parts up and a restore brings them back; the migration order is unchanged.
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = new URL('..', import.meta.url)
const { nameOf } = await import('../apps/api/db.ts')
const { LocalStore } = await import('../apps/api/local.ts')
const { init } = await import('../apps/api/server.ts')
const { editor, demoId } = await import('../apps/api/editor.ts')
const { inspect, loadRevision } = await import('../apps/api/catalog.ts')
// Bundled, as in project-rebase.mjs: the file asks for the interface's words, which are English with no page.
const { outputFiles } = await (await import('esbuild')).build({
  entryPoints: [fileURLToPath(new URL('apps/studio/project/extensions.ts', root))],
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
})
const ext = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))

const home = mkdtempSync(join(tmpdir(), 'aaa-extensions-'))
const s = await LocalStore.open(home)
const P = demoId
try {
  const c = await init(s, P)
  const bytes = async (rev) => (await s.bytes(P, (await inspect(s, P, 'studio-editor', rev)).files[0].hash)).toString()
  const head = () => editor(s, c, undefined, P)
  // A new client sends the shared fields and the parts, never format 1's fields (apps/studio/project/session.ts).
  const strip = ({ cues, presets, shaders, prism, ...rest }) => rest
  const save = async (state, base) => editor(s, c, { action: 'save', base: base ?? (await head()).revision, state }, P)

  // ---- 1. A format 1 document, as the editor wrote it before parts, opens and saves byte for byte.
  const old = {
    note: 'Ghi chú cũ',
    removed: ['test'],
    labels: { hit: 'Đòn' },
    cues: { hit: 0.5 },
    presets: '{"p":{"spread":2}}',
    shaders: '{"s":1}',
    prism: '[{"old":1}]',
    view: '{"item":"a"}',
    models: [],
  }
  assert.equal((await save(old, 0)).revision, 1)
  assert.equal(await bytes(1), JSON.stringify(old), 'format 1 is still the stored form when no other part is used')
  const opened = await head()
  assert.deepEqual(opened.state.extensions, {
    'cue-levels': { version: 1, data: { hit: 0.5 } },
    'vfx.presets': { version: 1, data: old.presets },
    'shader.presets': { version: 1, data: old.shaders },
    'prism.presets': { version: 1, data: old.prism },
  })
  assert.equal(opened.state.presets, old.presets, 'format 1 fields stay readable')
  assert.equal((await save(strip(opened.state))).revision, 2)
  assert.equal(await bytes(2), await bytes(1), 'an old document round-trips unchanged')
  // An old client that sends no shaders or prism leaves them as they were (format 1 cleared them).
  const older = { ...old, note: 'không có shader' }
  delete older.shaders
  delete older.prism
  assert.equal((await save(older)).revision, 3)
  assert.equal((await head()).state.shaders, old.shaders)
  // A document stored before shaders and prism existed opens with them empty.
  const raw = { ...older }
  await loadRevision(s, P, 'studio-editor', c, {
    base: 3,
    source: 'local-editor',
    scope: 'private',
    proof: 'Local workspace only',
    metadata: { editor: true, base: 3 },
    files: [{ name: 'workspace.json', base64: Buffer.from(JSON.stringify(raw)).toString('base64') }],
  })
  assert.equal((await head()).revision, 4)
  assert.equal((await head()).state.extensions['shader.presets'].data, '')
  assert.equal((await head()).state.prism, '')
  assert.equal((await save(old)).revision, 5)
  console.log('format 1 documents open, keep their fields and round-trip byte for byte')

  // ---- 2. A new tool's part, then the tool removed, the document saved, the tool reinstalled.
  let tool = { n: 3, list: ['a', 'ă'] }
  const spec = {
    id: 'test.tool',
    label: 'Công cụ thử',
    version: 1,
    limit: 1000,
    empty: () => ({ n: 0, list: [] }),
    valid: (d) => !!d && typeof d.n === 'number' && Array.isArray(d.list),
    capture: () => tool,
  }
  let applied
  let remove = ext.registerExtension({ ...spec, apply: (d) => (applied = d) })
  let state = strip((await head()).state)
  const first = ext.captureParts(state.extensions)
  assert.deepEqual(first.refused, [])
  await save({ ...state, extensions: first.parts })
  const withTool = await head()
  const part = withTool.state.extensions['test.tool']
  assert.deepEqual(part, { version: 1, data: tool })
  assert.deepEqual(JSON.parse(await bytes(withTool.revision)).extensions, { 'test.tool': part })
  assert.equal(withTool.state.presets, old.presets, 'format 1 fields are kept beside other parts')
  remove()
  state = strip(withTool.state)
  const gone = ext.captureParts(state.extensions)
  assert.equal(gone.parts['test.tool'], state.extensions['test.tool'], 'a part with no tool passes through untouched')
  await save({ ...state, note: 'không có công cụ', extensions: gone.parts })
  // An old client (format 1 fields only) saves too: the part it does not know stays.
  const plain = { ...(await head()).state }
  delete plain.extensions
  await save({ ...plain, note: 'client cũ', presets: '{"q":1}' })
  const after = await head()
  assert.equal(after.state.note, 'client cũ')
  assert.equal(after.state.extensions['vfx.presets'].data, '{"q":1}')
  assert.equal(JSON.stringify(after.state.extensions['test.tool']), JSON.stringify(part), 'the part is kept exactly')
  remove = ext.registerExtension({ ...spec, apply: (d) => (applied = d) })
  ext.openParts(after.state.extensions, after.revision)
  assert.deepEqual(applied, tool, 'the reinstalled tool gets its data back')
  remove()
  // Reinstalled at version 2, its upgrade runs on the saved version 1 data.
  remove = ext.registerExtension({
    ...spec,
    version: 2,
    valid: (d) => spec.valid(d) && typeof d.twice === 'number',
    upgrade: (d, from) => (from === 1 ? { ...d, twice: d.n * 2 } : d),
    apply: (d) => (applied = d),
  })
  assert.deepEqual(applied, { ...tool, twice: 6 }, 'registering late applies the open document, upgraded')
  remove()
  console.log('a removed tool leaves its part exactly; reinstalled, it gets the data back as saved or upgraded')

  // ---- 3. A too-large or invalid part is refused with a Vietnamese message; the rest is saved.
  const big = ext.registerExtension({
    id: 'test.big',
    label: 'Bảng lớn',
    version: 1,
    limit: 100,
    empty: () => '',
    valid: (d) => typeof d === 'string',
    capture: () => 'x'.repeat(101),
  })
  let bad = 'ok'
  const odd = ext.registerExtension({
    id: 'test.odd',
    label: 'Bảng lạ',
    version: 1,
    limit: 100,
    empty: () => '',
    valid: (d) => typeof d === 'string',
    capture: () => bad,
  })
  remove = ext.registerExtension(spec)
  tool = { n: 4, list: [] }
  state = strip((await head()).state)
  state.extensions['test.big'] = { version: 1, data: 'saved' }
  await save(state)
  state = strip((await head()).state)
  bad = 42
  const refusedSave = ext.captureParts(state.extensions)
  assert.deepEqual(
    refusedSave.refused.map((r) => r.code),
    ['EXTENSION_LIMIT', 'BAD_EXTENSION'],
  )
  assert.match(refusedSave.refused[0].message, /Bảng lớn is over the limit of .* was not saved/)
  assert.match(refusedSave.refused[1].message, /Bảng lạ holds data that is not valid/)
  assert.equal(refusedSave.parts['test.big'].data, 'saved', 'a refused part keeps its saved value')
  assert.equal(refusedSave.parts['test.odd'], undefined)
  assert.deepEqual(refusedSave.parts['test.tool'].data, tool, 'the other parts are saved')
  await save({ ...state, extensions: refusedSave.parts })
  assert.deepEqual((await head()).state.extensions['test.tool'].data, tool)
  big()
  odd()
  remove()
  // A long part has a limit for each entry too: the motions given to the characters (packages/project-api/join.ts).
  let row = { item: 'crane', text: { keys: 'x'.repeat(64000) }, order: 1 }
  const given = ext.registerExtension({ id: 'motion.given', label: 'Động tác', version: 1, limit: 500000, empty: () => '', valid: (d) => typeof d === 'string', capture: () => JSON.stringify({ 'crane own-1': row }) })
  const long = ext.captureParts(state.extensions)
  assert.deepEqual([long.refused.map((r) => r.code), long.parts['motion.given']], [['EXTENSION_LIMIT'], undefined])
  assert.match(long.refused[0].message, /One entry of Động tác is over the limit of 64 thousand characters/)
  row = { ...row, text: { keys: 'x'.repeat(60000) } }
  assert.deepEqual(ext.captureParts(state.extensions).refused, [])
  given()
  // The server refuses the same on its own: the whole save, so the document stays whole.
  const before = await head()
  const refuse = (extensions, code) =>
    assert.rejects(() => save({ ...strip(before.state), note: 'không được lưu', extensions }), (e) => e.message === code)
  await refuse({ ...before.state.extensions, 'test.big': { version: 1, data: 'x'.repeat(500001) } }, 'EXTENSION_LIMIT')
  await refuse({ ...before.state.extensions, 'Sai Mã': { version: 1, data: 1 } }, 'BAD_EXTENSION')
  await refuse({ ...before.state.extensions, 'test.v': { version: 0, data: 1 } }, 'BAD_EXTENSION')
  await refuse({ ...before.state.extensions, 'test.v': { version: 1, data: 1, extra: 1 } }, 'BAD_EXTENSION')
  await refuse({ ...before.state.extensions, 'test.v': { version: 1 } }, 'BAD_EXTENSION')
  await refuse([], 'BAD_EXTENSION')
  await refuse(Object.fromEntries(Array.from({ length: 65 }, (_, i) => ['test.p' + i, { version: 1, data: i }])), 'EXTENSION_LIMIT')
  assert.deepEqual(await head(), before, 'a refused save changes nothing')
  const words = readFileSync(new URL('apps/studio/project/errors.ts', root), 'utf8')
  for (const code of ['EXTENSION_LIMIT', 'BAD_EXTENSION'])
    assert.match(words, new RegExp(code + `: t\\(["']A tool's data [^"]+["']\\)`), 'the panel says ' + code + ' in words')
  // A part saved by a newer build is kept, not overwritten by an older tool.
  remove = ext.registerExtension({ ...spec, apply: (d) => (applied = d) })
  const newer = { ...before.state.extensions, 'test.tool': { version: 9, data: { future: true } } }
  ext.openParts(newer, before.revision)
  assert.deepEqual(applied, spec.empty())
  const kept = ext.captureParts(newer)
  assert.equal(kept.refused[0].code, 'NEWER_EXTENSION')
  assert.deepEqual(kept.parts['test.tool'], { version: 9, data: { future: true } })
  remove()
  console.log('too-large, invalid and newer parts are refused with a Vietnamese message and nothing else is lost')

  // ---- 4. A reset backs the parts up; a restore brings them back exactly.
  const full = await head()
  const reset = await editor(s, c, { action: 'reset', base: full.revision }, P)
  assert.deepEqual(Object.keys(reset.state.extensions).sort(), ['cue-levels', 'prism.presets', 'shader.presets', 'vfx.presets'])
  assert.equal(reset.state.presets, '')
  const backups = await s.files.list(nameOf(P, 'backups'))
  const copies = await Promise.all(backups.map(async (f) => JSON.parse(await s.files.get(f.name))))
  const copy = copies.find((b) => b.revision === full.revision)
  assert.deepEqual(copy.state.extensions['test.tool'], full.state.extensions['test.tool'], 'the backup holds the parts')
  assert.equal(copy.state.presets, full.state.presets, 'the backup keeps the stored form')
  const restored = await editor(s, c, { action: 'restore', base: reset.revision, revision: full.revision }, P)
  assert.deepEqual(restored.state.extensions, full.state.extensions)
  assert.equal(await bytes(restored.revision), await bytes(full.revision))
  console.log('reset backs up every part and restore brings them back byte for byte')

  // ---- 5. The migration order is unchanged: 001 to 007, in order, nothing renumbered or inserted.
  const ORDER = ['001-catalog.sql', '002-release.sql', '003-jobs.sql', '004-requests.sql', '005-avatars.sql', '006-avatar-current.sql', '007-editor-projects.sql']
  const dir = new URL('apps/api/', root)
  assert.deepEqual(readdirSync(dir).filter((f) => /^\d{3}-.+\.sql$/.test(f)).sort(), ORDER)
  const store = readFileSync(new URL('local.ts', dir), 'utf8')
  assert.ok(store.includes(JSON.stringify(ORDER).slice(1, -1).replaceAll('"', "'").replaceAll(',', ', ')), 'local.ts applies them in this order')
  const applied7 = await s.all('select version, checksum from schema_migrations order by version')
  assert.deepEqual(applied7.map((r) => r.version), [1, 2, 3, 4, 5, 6, 7])
  ORDER.forEach((f, i) =>
    assert.equal(applied7[i].checksum, createHash('sha256').update(readFileSync(new URL(f, dir), 'utf8')).digest('hex'), f),
  )
  console.log('migrations 001 to 007 keep their order and checksums')
} finally {
  await s.close()
  rmSync(home, { recursive: true, force: true })
}
console.log('project-extensions: passed')
