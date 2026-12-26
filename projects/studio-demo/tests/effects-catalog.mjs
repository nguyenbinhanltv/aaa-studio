// The move layers and the tuned fields this project declares (studio/effects/catalog.ts) keep their ids and labels: presets
// people saved name them, and the Studio's workshop reads them. How the Studio works a declaration is its own test's
// (tests/studio-effects-contract.mjs).
//   node projects/studio-demo/tests/effects-catalog.mjs
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const out = await build({ entryPoints: [fileURLToPath(new URL('../studio/effects/catalog.ts', import.meta.url))], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const { LAYERS, TUNE } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'))
assert.deepEqual(LAYERS.map((l) => l.id), ['blade', 'trail', 'shockwave', 'shake'], 'layer ids')
assert.deepEqual(TUNE.fields.map((f) => f.label), ['ink (r g b)', 'qi (r g b)', 'erosion'], 'tuned fields')
assert.equal(TUNE.layer, 'blade')
console.log('effects-catalog: layers', LAYERS.map((l) => l.id).join(' '), '· tune', TUNE.title)
