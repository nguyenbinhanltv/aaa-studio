// poll() of the Studio's signals (apps/studio/ui/store.ts), in Node: no build or browser.
//   node tests/studio-store.mjs
// Proves: what a run reads may be what the poll hangs on (a list that comes new with each answer): the next run still waits
// its time. Turned off and on again it asks at once; off, it asks nothing.
import assert from 'node:assert/strict'
import { build } from 'esbuild'

const { outputFiles } = await build({ entryPoints: ['apps/studio/ui/store.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error', define: { 'import.meta.env': '{}' } })
globalThis.window = globalThis
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 1)
const { signal, computed, poll } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

const list = signal([{ status: 'new' }])
const waits = computed(() => list().some((n) => n.status !== 'fixed'))
let answer = 'new'
const { stats } = poll(waits, async () => void list.set([{ status: answer }]), { ms: 200 })
await wait(700)
assert.ok(stats.runs >= 2 && stats.runs <= 4, `${stats.runs} runs in 700 ms, one each 200 ms`)

answer = 'fixed'
await wait(300)
const settled = stats.runs
await wait(500)
assert.equal(stats.runs, settled, 'nothing waits, and nothing is asked')

list.set([{ status: 'new' }])
await wait(60)
assert.equal(stats.runs, settled + 1, 'on again: asked at once')
console.log('[studio-store] poll: one run each time, whatever it reads: ok')
