// U4.5: joining two windows' edits of one project (apps/studio/project/rebase.ts) and when a view counts as another
// place (place.ts), in Node with no browser or build: the modules are bundled in memory by esbuild,
// and with no page there are no Vietnamese words, so they speak English.
//   node tests/project-rebase.mjs
// Proves, field by field: a change on one side is kept, whichever side; the same change on both is no question; two
// different changes of one field are named with what each side has and never settled without a choice; the choice given
// is the one kept; the joined document only holds models the store holds, at its revision; a view nobody moved never
// speaks against the other window's; what plays by itself moves no place, and neither does an address, which rounds.
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const out = await build({
  stdin: {
    contents: [
      "export { rebase, differences, rebasePart, canonical } from './apps/studio/project/rebase.ts'",
      "export { keptView, placeKey, samePlace } from './apps/studio/project/place.ts'",
      "export { registerExtension } from './apps/studio/project/extensions.ts'",
      "export { MAPS } from './packages/project-api/join.ts'",
    ].join('\n'),
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
})
const { rebase, differences, rebasePart, canonical, keptView, placeKey, samePlace, registerExtension, MAPS } = await import(
  'data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64')
)

const text = { version: 1, limit: 1e5, empty: () => '', valid: (d) => typeof d === 'string' }
registerExtension({ ...text, id: 'test.presets', label: 'Preset thử', entries: true })
registerExtension({ ...text, id: 'test.list', label: 'Danh sách thử' })
registerExtension({ id: 'test.levels', label: 'Mức thử', version: 1, limit: 1e5, empty: () => ({}), valid: () => true, entries: true, words: (v) => v * 100 + '%' })

const part = (data, version = 1) => ({ version, data })
const base = {
  note: 'gốc',
  labels: { a: 'A' },
  removed: ['r1'],
  view: '{"item":"x"}',
  models: [{ id: 'm1', label: 'Một', rev: 1 }, { id: 'm2', label: 'Hai', rev: 1 }],
  extensions: { 'test.presets': part('{"p":{"n":1}}'), 'test.list': part('[1]'), 'test.levels': part({ hit: 1 }), 'gone.tool': part({ any: true }) },
}
const doc = (change = {}) => ({ ...structuredClone(base), ...change })
const ext = (change) => ({ extensions: { ...structuredClone(base.extensions), ...change } })
const join = (mine, theirs, o) => rebase(base, doc(mine), doc(theirs), o)
const fields = (r) => r.conflicts.map((c) => c.field)

// ---- one side, the other side, both alike, nobody
assert.deepEqual(join({}, {}), { state: base, conflicts: [] }, 'nothing changed gives the same document')
assert.equal(join({ note: 'mới' }, {}).state.note, 'mới')
assert.equal(join({}, { note: 'mới' }).state.note, 'mới')
assert.deepEqual(join({ note: 'như nhau' }, { note: 'như nhau' }).conflicts, [])
{
  const r = join({ note: 'của tôi', labels: { a: 'A', b: 'B' } }, { labels: { a: 'A2' }, removed: ['r1', 'r2'] })
  assert.deepEqual(r.conflicts, [])
  assert.deepEqual(r.state.labels, { a: 'A2', b: 'B' }, 'names of different assets are both kept')
  assert.equal(r.state.note, 'của tôi')
  assert.deepEqual(r.state.removed, ['r1', 'r2'])
}
assert.deepEqual(join({ removed: [] }, { removed: ['r1', 'r2'] }).state.removed, ['r2'], 'one put back here, another taken out there')

// ---- both changed one field: named, never settled without a choice
{
  const mine = { note: 'của tôi' }, theirs = { note: 'của họ' }
  const r = join(mine, theirs)
  assert.deepEqual(r.conflicts, [{ field: 'note', label: 'Project notes', mine: 'của tôi', theirs: 'của họ' }])
  assert.equal(join(mine, theirs, { choices: { note: 'theirs' } }).state.note, 'của họ')
  assert.equal(join(mine, theirs, { choices: { note: 'mine' } }).state.note, 'của tôi')
  assert.deepEqual(join(mine, theirs, { choices: { note: 'mine' } }).conflicts, [])
  assert.equal(join({ note: '' }, theirs).conflicts[0].mine, 'Empty')
}
{
  const r = join({ labels: {} }, { labels: { a: 'A2' } }, { names: { asset: () => 'a.glb' } })
  assert.deepEqual(r.conflicts, [{ field: 'labels.a', label: 'Name of a.glb', mine: 'a.glb', theirs: 'A2' }], 'a name taken back here and changed there')
}

// ---- models: the store's list, less what was deleted here, with the names given here
{
  const [m1, m2] = base.models
  const r = join({ models: [{ ...m1, label: 'Một mới' }] }, { models: [m1, m2, { id: 'm3', label: 'Ba', rev: 1 }] })
  assert.deepEqual(r.conflicts, [])
  assert.deepEqual(r.state.models, [{ ...m1, label: 'Một mới' }, { id: 'm3', label: 'Ba', rev: 1 }], 'renamed and deleted here, added there')
  const swapped = join({ models: [{ ...m1, label: 'Một mới' }, m2] }, { models: [m2, { ...m1, rev: 2 }] })
  assert.deepEqual(swapped.conflicts, [])
  assert.deepEqual(swapped.state.models, [m2, { ...m1, label: 'Một mới', rev: 2 }], 'the new file with the name given here, at the revision the store has')
  const deleted = join({ models: [m2] }, { models: [m2, { ...m1, rev: 2 }] })
  assert.deepEqual(deleted.conflicts, [{ field: 'models.m1', label: 'Model Một', mine: 'Delete', theirs: 'Replace the file' }], 'deleted here, a new file there')
  assert.deepEqual(join({ models: [m2] }, { models: [m2, { ...m1, rev: 2 }] }, { choices: { 'models.m1': 'mine' } }).state.models, [m2])
  assert.deepEqual(join({ models: [m2] }, { models: [m2, { ...m1, rev: 2 }] }, { choices: { 'models.m1': 'theirs' } }).state.models, [m2, { ...m1, rev: 2 }])
  // The store keeps a deleted model's versions: a name given here can still win.
  const lost = [{ models: [{ ...m1, label: 'Một mới' }, m2] }, { models: [m2] }]
  assert.deepEqual(join(...lost).conflicts, [{ field: 'models.m1', label: 'Model Một', mine: 'Rename it Một mới', theirs: 'Delete' }], 'renamed here, deleted there')
  assert.deepEqual(join(...lost, { choices: { 'models.m1': 'theirs' } }), { state: doc({ models: [m2] }), conflicts: [] })
  assert.deepEqual(join(...lost, { choices: { 'models.m1': 'mine' } }), { state: doc({ models: [m2, { ...m1, label: 'Một mới' }] }), conflicts: [] })
  assert.deepEqual(join({ models: [m1, m2] }, { models: [m2] }), { state: doc({ models: [m2] }), conflicts: [] }, 'untouched here, deleted there')
  assert.deepEqual(join({ models: [m2] }, { models: [m2] }).conflicts, [], 'deleted on both sides')
}

// ---- models: a version gone back to, and a deleted model put back
{
  const b = doc({ models: [{ id: 'm1', label: 'Một', rev: 3 }] }), at = (rev, label = 'Một') => doc({ models: [{ id: 'm1', label, rev }] })
  const go = (mine, theirs, choices) => rebase(b, mine, theirs, { choices })
  assert.deepEqual(go(at(1), at(3, 'Một mới')), { state: at(1, 'Một mới'), conflicts: [] }, 'an older version here, a name there')
  assert.deepEqual(go(at(3), at(1)), { state: at(1), conflicts: [] })
  assert.deepEqual(go(at(1), at(1)), { state: at(1), conflicts: [] }, 'both went back to the same')
  assert.deepEqual(go(at(1), at(4)).conflicts, [{ field: 'models.m1.rev', label: 'Version of the model Một', mine: 'Version 1', theirs: 'Version 4' }], 'an older version here, a new file there')
  assert.deepEqual(go(at(1), at(2), { 'models.m1.rev': 'mine' }), { state: at(1), conflicts: [] })
  assert.deepEqual(go(at(1), at(2), { 'models.m1.rev': 'theirs' }), { state: at(2), conflicts: [] })
  assert.equal(go(doc({ models: [] }), at(1)).conflicts[0].theirs, 'Use version 1')
  assert.equal(go(at(2, 'Tên'), doc({ models: [] })).conflicts[0].mine, 'Use version 2 and rename it Tên')
  const none = doc({ models: [] })
  assert.deepEqual(rebase(none, at(2), none), { state: at(2), conflicts: [] }, 'put back here')
  assert.deepEqual(rebase(none, none, at(2)), { state: at(2), conflicts: [] }, 'put back there')
  assert.deepEqual(rebase(none, at(2), at(3)), { state: at(3), conflicts: [] }, 'put back on both sides: as the store has it')
}

// ---- tools' parts: entry by entry where the tool says so, else as one value
{
  const r = join(ext({ 'test.presets': part('{"p":{"n":1},"mine":2}') }), ext({ 'test.presets': part('{"p":{"n":5}}') }))
  assert.deepEqual(r.conflicts, [])
  assert.deepEqual(JSON.parse(r.state.extensions['test.presets'].data), { p: { n: 5 }, mine: 2 })
  const both = join(ext({ 'test.presets': part('{"p":{"n":2}}') }), ext({ 'test.presets': part('') }))
  assert.deepEqual(both.conflicts, [{ field: 'extensions.test.presets.p', label: 'Preset thử “p”', mine: 'Changed', theirs: 'Deleted' }])
  assert.equal(join(ext({ 'test.presets': part('{"p":{"n":2}}') }), ext({ 'test.presets': part('') }), { choices: { 'extensions.test.presets.p': 'theirs' } }).state.extensions['test.presets'].data, '', 'no entry left is the empty text')
  assert.deepEqual(join(ext({ 'test.presets': part('{"p":{"n":2}}') }), ext({ 'test.presets': part('{"p":{"n":2}, "q":1}') })).conflicts, [], 'the same entry on both sides')
  assert.deepEqual(join(ext({ 'test.levels': part({ hit: 0.5 }) }), ext({ 'test.levels': part({ hit: 0.8 }) }), { names: { entry: () => 'Trúng' } }).conflicts, [
    { field: 'extensions.test.levels.hit', label: 'Mức thử “Trúng”', mine: '50%', theirs: '80%' },
  ])
  assert.deepEqual(fields(join(ext({ 'test.list': part('[1,2]') }), ext({ 'test.list': part('[1,3]') }))), ['extensions.test.list'], 'a list is one value')
  assert.deepEqual(fields(join(ext({ 'test.levels': part({ hit: 0.5 }) }), ext({ 'test.levels': part({ hit: 1 }, 2) }))), ['extensions.test.levels'], 'another version is one value')
  assert.deepEqual(join({}, ext({ 'gone.tool': part({ any: false }), 'new.tool': part(1) })).state.extensions['new.tool'], part(1), 'parts of tools this page does not have come from the store')
  assert.deepEqual(rebasePart('test.presets', part(''), part('{"a":1}'), part('{"b":2}')).conflicts, [])
}

// ---- the motions given to the characters: each is an entry, and so is how far the arms of one hang
{
  registerExtension({ ...text, id: 'motion.given', label: 'Động tác', entries: MAPS.has('motion.given') })
  const given = (rows) => ext({ 'motion.given': part(JSON.stringify(rows)) }), wave = { item: 'crane', motion: 'wave-1', order: 1000 }, walk = { ...wave, motion: 'walk-2' }, arms = { item: 'crane', arms: 2 }
  const from = doc(given({ 'crane wave-1': wave })), go = (mine, theirs, o) => rebase(from, doc(given(mine)), doc(given(theirs)), o)
  const r = go({ 'crane wave-1': { ...wave, order: 1500 }, crane: arms }, { 'crane wave-1': wave, 'crane walk-2': walk, 'ogre wave-1': { ...wave, item: 'ogre' } })
  assert.deepEqual(r.conflicts, [])
  assert.deepEqual(JSON.parse(r.state.extensions['motion.given'].data), { 'crane wave-1': { ...wave, order: 1500 }, 'crane walk-2': walk, 'ogre wave-1': { ...wave, item: 'ogre' }, crane: arms }, 'two windows, different rows: both keep them')
  const twice = [{ 'crane wave-1': { ...wave, order: 1500 } }, { 'crane wave-1': { ...wave, order: 2500 } }]
  assert.deepEqual(fields(go(...twice)), ['extensions.motion.given.crane wave-1'], 'the same row twice asks')
  assert.equal(JSON.parse(go(...twice, { choices: { 'extensions.motion.given.crane wave-1': 'theirs' } }).state.extensions['motion.given'].data)['crane wave-1'].order, 2500)
}

// ---- the view: every save captures it, so only one moved here speaks against theirs
{
  const mine = { view: '{"item":"mine"}' }, theirs = { view: '{"item":"theirs"}' }
  assert.equal(join(mine, theirs).state.view, theirs.view, 'not moved here: theirs stays')
  assert.equal(join(mine, {}).state.view, mine.view, 'nobody else saved one: the captured one is kept')
  assert.deepEqual(fields(join(mine, theirs, { viewTouched: true })), ['view'])
  assert.equal(join(mine, theirs, { viewTouched: true, choices: { view: 'theirs' } }).state.view, theirs.view)
  const played = { view: '{"v":2,"item":"x","clip":"c","t":3,"run":true}' }
  assert.deepEqual(rebase(doc({ view: '{"v":2,"item":"x","clip":"c"}' }), doc(mine), doc(played), { viewTouched: true, sameView: samePlace }).conflicts, [], 'their clip only played on')
}

// ---- nothing is dropped: over seeded random documents, every name, removed asset, model and preset ends as the rule says
{
  let seed = 7
  const rnd = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), (seed >> 8) % n)
  const ids = ['a', 'b', 'c', 'd']
  const map = () => Object.fromEntries(ids.filter(() => rnd(3)).map((id) => [id, 'v' + rnd(3)]))
  const make = (models) => ({
    note: 'n' + rnd(3), view: '', labels: map(), removed: ids.filter(() => rnd(2)), models,
    extensions: { 'test.presets': part(JSON.stringify(map())) },
  })
  const start = ids.map((id) => ({ id, label: 'gốc', rev: 1 }))
  // Each side may rename, delete, and change the version; the other one also adds a model.
  const edited = () => start.filter(() => rnd(4)).map((m) => ({ ...m, label: rnd(2) ? 'tên' + rnd(2) : m.label, rev: rnd(3) ? 1 : 2 + rnd(2) }))
  let asked = 0
  for (let i = 0; i < 4000; i++) {
    const b = make(start), m = make(edited()), t = make([...edited(), ...(rnd(2) ? [{ id: 'new', label: 'Mới', rev: 1 }] : [])])
    const r = rebase(b, m, t)
    const named = new Set(fields(r))
    const rule = (field, was, mine, theirs, got) => {
      const clash = mine !== was && theirs !== was && mine !== theirs
      assert.equal(named.has(field), clash, field + ' ' + JSON.stringify({ was, mine, theirs }))
      if (!clash) assert.equal(got, mine !== was ? mine : theirs, field)
      asked += clash
    }
    rule('note', b.note, m.note, t.note, r.state.note)
    const presets = [b, m, t, r.state].map((d) => JSON.parse(d.extensions['test.presets'].data || '{}'))
    for (const id of ids) {
      rule('labels.' + id, b.labels[id], m.labels[id], t.labels[id], r.state.labels[id])
      rule('extensions.test.presets.' + id, ...presets.map((d) => d[id]))
      const [was, mine, theirs, got] = [b, m, t, r.state].map((d) => d.removed.includes(id))
      assert.equal(got, mine !== was ? mine : theirs, 'removed ' + id)
    }
    // A model is there as the rule says: its name and its version each on their own, its presence as one.
    for (const side of ['mine', 'theirs']) {
      const done = rebase(b, m, t, { choices: Object.fromEntries(r.conflicts.map((c) => [c.field, side])) })
      assert.deepEqual(done.conflicts, [])
      const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
      const pick = (was, mine, theirs) => (eq(mine, theirs) || eq(theirs, was) ? mine : eq(mine, was) ? theirs : side === 'mine' ? mine : theirs)
      for (const id of [...ids, 'new']) {
        const [was, mine, theirs, got] = [b, m, t, done.state].map((d) => d.models.find((x) => x.id === id))
        assert.deepEqual(got, mine && theirs ? { id, label: pick(was.label, mine.label, theirs.label), rev: pick(was.rev, mine.rev, theirs.rev) } : pick(was, mine, theirs), 'model ' + id)
      }
    }
  }
  assert.ok(asked > 1000, asked + ' fields asked')
}

// ---- what a window is told
assert.deepEqual(differences(base, doc({ note: 'x', ...ext({ 'test.presets': part('') }) })), ['Project notes', 'Preset thử'])
assert.deepEqual(differences(base, doc({ removed: ['r1'], labels: { a: 'A' } })), [])
assert.equal(canonical({ b: 1, a: { d: 1, c: 2 } }), canonical({ a: { c: 2, d: 1 }, b: 1 }), 'the order of keys is no change')

// ---- a place
const view = { v: 2, ws: 'animation', item: 'x', arena: 'neutral-grid', clip: 'idle', t: 1, run: true, fps: 30, speed: 1, loop: true, still: false, shot: 'full', cam: [0, 0, 1], pal: '', bloom: true, q: 'auto', dummy: false }
const at = placeKey(view)
assert.equal(placeKey({ ...view, t: 2.5, tab: 'Rig', dock: 'LOD', fps: 60 }), at, 'time that runs and the tabs are no place')
assert.equal(placeKey({ ...view, run: undefined, t: 0 }), at, 'a clip that stands at its start neither')
assert.equal(placeKey({ ...view, mode: 'weight', bone: 'Head', hide: ['/Body/Coat'] }), at, 'nor the way the model is drawn for now')
assert.deepEqual([keptView({ ...view, mode: 'weight', bone: 'Head', hide: ['/Body/Coat'] }), keptView(view), keptView(null)], [view, view, null], 'what a project keeps of a view')
for (const change of [{ item: 'y' }, { ws: 'vfx' }, { clip: 'walk' }, { cam: [0.1, 0, 1] }, { near: [0, 1, 0, 4] }, { arena: 'studio' }, { fx: 'E' }, { run: undefined, t: 1 }, { held: { 'a|b': 1 } }, { room: { id: 'r' } }])
  assert.notEqual(placeKey({ ...view, ...change }), at, JSON.stringify(change))
// What a character of the project stands in by itself: a view from before there was anything to stand in names no clip.
const stands = { ...view, clip: 'stand-1' }, bare = { ...view, clip: undefined, t: undefined, run: undefined }
assert.equal(placeKey(stands), placeKey(bare), 'the way to stand is no place')
assert.equal(placeKey({ ...stands, run: undefined, t: 0 }), placeKey(bare), 'nor held at its start')
assert.notEqual(placeKey({ ...stands, run: undefined, t: 1 }), placeKey(bare), 'held at a moment it is')
assert.notEqual(placeKey({ ...view, clip: 'run-1' }), placeKey(bare), 'another base motion is one, like any clip')
assert.equal(placeKey({ ...view, cam: [2, 0, 1] }, true), placeKey(view, true), 'a camera going round by itself')
// An address keeps three decimals (state.ts link): opened again from it, the picture moved by hand and the held clip are where they were.
const exact = { ...view, run: undefined, t: 0.4167, near: [-0.19725472939151514, 1.0336503750150396, 0.0005, 4.041044776119354] }
assert.equal(placeKey({ ...exact, near: [-0.197, 1.034, 0.001, 4.041] }), placeKey(exact), 'a moved picture, from its address')
assert.notEqual(placeKey({ ...exact, near: [-0.198, 1.034, 0.001, 4.041] }), placeKey(exact), 'a millimetre is a place')
assert.equal(placeKey({ ...exact, t: 0.417 }), placeKey(exact), 'a held clip, from its address')
assert.notEqual(placeKey({ ...exact, t: 0.418 }), placeKey(exact), 'the next moment is another place')
const empty = { ...view, item: 'stage', clip: undefined, t: undefined, run: undefined }
assert.equal(placeKey({ ...empty, ws: 'character', shot: 'back', cam: [1, 0, 1], near: [0.2, 1, 0, 4] }), placeKey(empty), 'looking around an empty stage')
assert.notEqual(placeKey({ ...empty, arena: 'neutral-grid:dark' }), placeKey(empty), 'its light is a place')
assert.ok(samePlace('', '') && !samePlace('', '{"item":"x"}') && samePlace('{"item":"a","t":1}', '{"item":"a","t":2}'))
console.log('project-rebase: every field joins by itself, a field both changed waits for a choice, and playing moves no place')
