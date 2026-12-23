// The Studio's history with scopes (Studio upgrade U4.4, apps/studio/ui/history.ts), in Node: no build or browser.
//   node tests/studio-history.mjs
// Proves: an entry carries the scope it was made in ({ project, ws, item }); undo and redo take the newest entry of the
// scope now and leave the others in place; next() counts the newer entries of other places a press leaves, and names
// them; an entry `by: "workspace"` follows its workspace across items; a new entry clears the redo of its own scope
// only; a merge never crosses scopes; an entry pushed with a scope read before an await keeps it; an entry whose undo
// throws stays where it was; one whose server refused it goes back where it was, under what was done meanwhile; take()
// undoes one entry wherever it was made; moved() tells the watchers once.
import assert from 'node:assert/strict'

const { history } = await import('../apps/studio/ui/history.ts')

let here = { project: 'demo', ws: 'character', item: 'hiyuki' }
const go = (ws, item = here.item) => (here = { ...here, ws, item })
history.scope(() => here, (s, h) => (s.ws !== h.ws ? 'ws:' + s.ws : 'item:' + s.item))

const value = { a: 0, b: 0, ground: 'light', features: '' }
const set = (k, label, to, o = {}) => {
  const was = value[k]
  value[k] = to
  return history.push({ label, undo: () => (value[k] = was), redo: () => (value[k] = to), ...o })
}

// Nhân vật: an item edit and a workspace edit; Xưởng nhân vật: a field of character A.
set('a', 'A', 1)
set('ground', 'Sân Tối', 'dark', { by: 'workspace' })
go('charakuru', 'char-a')
set('features', 'Đặc điểm cần giữ', 'Tóc bạc')
assert.deepEqual(history.list(), { undo: ['Đặc điểm cần giữ'], redo: [] }, 'the workshop lists only its own step')

// Back in Nhân vật: Ctrl+Z takes the stage back, then the item edit; the workshop field never.
go('character', 'hiyuki')
assert.deepEqual(history.list().undo, ['A', 'Sân Tối'])
assert.deepEqual(history.next('undo'), { label: 'Sân Tối', skipped: 1, places: ['ws:charakuru'] }, 'the newer workshop step is counted and named')
assert(history.undo())
assert.equal(value.ground, 'light')
assert(history.undo())
assert.equal(value.a, 0)
assert.equal(history.undo(), false, 'nothing of Nhân vật is left')
assert.equal(value.features, 'Tóc bạc', 'Ctrl+Z in Nhân vật undid a workshop field')
assert.deepEqual(history.next('undo'), { label: null, skipped: 1, places: ['ws:charakuru'] }, 'with nothing here, next() says where the steps are')

// A row per entry, with its scope and whether it is of the scope now.
const rows = history.rows()
assert.deepEqual(rows.undo.map((r) => [r.label, r.ws, r.item, r.by, r.here]), [['Đặc điểm cần giữ', 'charakuru', 'char-a', 'item', false]])
assert.deepEqual(rows.redo.map((r) => [r.label, r.here]), [['Sân Tối', true], ['A', true]])

// Redo in Nhân vật, after a workspace step made on another item: the stage step follows the workspace, the item step
// stays with its item.
go('character', 'tacet')
assert.deepEqual(history.list().redo, ['Sân Tối'], 'a workspace step is redone from any item')
assert(history.redo())
assert.equal(value.ground, 'dark')
assert.deepEqual(history.next('redo'), { label: null, skipped: 1, places: ['item:hiyuki'] }, 'the item step waits for its item')
go('character', 'hiyuki')
assert(history.redo())
assert.equal(value.a, 1)

// A new entry clears what could be redone in its own scope only.
go('charakuru', 'char-a')
assert(history.undo())
assert.equal(value.features, '')
go('character', 'hiyuki')
set('b', 'B', 1)
go('charakuru', 'char-a')
assert.deepEqual(history.list().redo, ['Đặc điểm cần giữ'], 'an edit in Nhân vật cleared the workshop redo')
assert(history.redo())
assert.equal(value.features, 'Tóc bạc')

// Another character of the workshop: its own scope.
go('charakuru', 'char-b')
assert.deepEqual(history.list().undo, [])
assert.equal(history.undo(), false)
assert.deepEqual(history.next('undo').places, ['item:char-a', 'ws:character'])
assert.equal(value.features, 'Tóc bạc')

// Merging: the open entry merges with the same key in the same scope, never across scopes.
go('character', 'hiyuki')
set('a', 'A 2', 2, { mergeKey: 'drag' })
set('a', 'A 3', 3, { mergeKey: 'drag' })
go('character', 'tacet')
set('a', 'A 4', 4, { mergeKey: 'drag' })
go('character', 'hiyuki')
assert.equal(history.list().undo.at(-1), 'A 3', 'two pushes of one drag are one entry, a push on another item is not')
assert(history.undo())
assert.equal(value.a, 1)
go('character', 'tacet')
assert(history.undo())
assert.equal(value.a, 3, 'tacet\'s entry undoes to the value it found')

// A scope read before an await: the entry belongs where the edit began.
go('charakuru', 'char-a')
const began = history.here()
go('character', 'hiyuki')
set('features', 'Đặc điểm cần giữ', 'Mắt xanh', { scope: began })
assert(!history.list().undo.includes('Đặc điểm cần giữ'), 'the late entry landed in Nhân vật')
go('charakuru', 'char-a')
assert(history.undo())
assert.equal(value.features, 'Tóc bạc')

// An undo that throws keeps its entry, and the error goes on.
go('animation', 'hiyuki')
history.push({ label: 'Hỏng', undo: () => { throw new Error('broken') }, redo: () => {} })
assert.throws(() => history.undo(), /broken/)
assert.deepEqual(history.list().undo, ['Hỏng'], 'the entry was lost')
assert.equal(history.replaying, false)

// take(): one entry, wherever it was made.
const kept = set('b', 'B 2', 2)
go('vfx', 'hiyuki')
assert(history.take(kept))
assert.equal(value.b, 1)
go('animation', 'hiyuki')
assert.deepEqual(history.list(), { undo: ['Hỏng'], redo: ['B 2'] }, 'take() on top leaves the entry to redo')

// A step that asks a server: it leaves its stack at once and comes back to its place when it was refused.
go('sfx', 'hiyuki')
let saves = [] // the answers still to come
const server = (label) => ({ label, undo: () => new Promise((yes, no) => saves.push([yes, no])), redo: () => new Promise((yes, no) => saves.push([yes, no])) })
const answer = (ok) => (ok instanceof Error ? saves.shift()[1](ok) : saves.shift()[0](ok))
history.push(server('Một'))
const second = history.push(server('Hai'))
let asked = history.undo()
assert(asked instanceof Promise, 'undo() does not hand on the answer')
assert.deepEqual(history.list(), { undo: ['Một'], redo: ['Hai'] }, 'the step does not leave before the answer')
answer(true)
assert.equal(await asked, true)
assert.deepEqual(history.list(), { undo: ['Một'], redo: ['Hai'] })
asked = history.redo()
answer(false)
assert.equal(await asked, false)
assert.deepEqual(history.list(), { undo: ['Một'], redo: ['Hai'] }, 'a redo that was refused')
asked = history.redo()
answer(true)
await asked
const both = [history.undo(), history.undo()]
assert.deepEqual(history.list(), { undo: [], redo: ['Hai', 'Một'] })
answer(false)
answer(false)
assert.deepEqual(await Promise.all(both), [false, false])
assert.deepEqual(history.list(), { undo: ['Một', 'Hai'], redo: [] }, 'two refused undos: in the order they were made')
asked = history.undo()
set('b', 'B 3', 3)
answer(false)
await asked
assert.deepEqual(history.list(), { undo: ['Một', 'Hai', 'B 3'], redo: [] }, 'a refused undo goes under the step made meanwhile')
asked = history.take(second)
assert.deepEqual(history.list().undo, ['Một', 'B 3'])
answer(false)
assert.equal(await asked, false)
assert.deepEqual(history.list(), { undo: ['Một', 'Hai', 'B 3'], redo: [] }, 'a refused take()')
assert(history.undo())
asked = history.undo()
answer(new Error('no server'))
await assert.rejects(asked, /no server/)
assert.deepEqual(history.list(), { undo: ['Một', 'Hai'], redo: ['B 3'] }, 'an answer that throws')
asked = history.undo()
const again = history.redo()
answer(false)
answer(true)
await Promise.all([asked, again])
assert.deepEqual(history.list().undo, ['Một', 'Hai'], 'undone and done again before the answer: once in the list')

// moved(): the watchers once, after the caller.
let told = 0
const stop = history.watch(() => told++)
history.moved()
history.moved()
assert.equal(told, 0, 'moved() told the watchers at once')
await Promise.resolve()
assert.equal(told, 1, 'moved() twice is one call')
stop()

console.log('[studio-history] scoped undo and redo: ok')
