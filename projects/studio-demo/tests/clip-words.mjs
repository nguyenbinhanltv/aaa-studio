// Every clip, part and move name in HIYUKI's motion data has its English in content/characters/hiyuki-words.ts.
//   node projects/studio-demo/tests/clip-words.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { kit, sequences } from '../content/effects/hiyuki-combat/kit.mjs'

const at = (path) => new URL('../content/characters/' + path, import.meta.url)
const raw = (path) => gunzipSync(readFileSync(at(path)))
const labels = new Set([...Object.values(kit).map((m) => m.label), ...sequences.map(([label]) => label)])
for (const file of ['jade', 'moon', 'star', 'unity', 'violet']) for (const p of JSON.parse(raw(`hiyuki-twin/${file}.json.gz`)).parts) labels.add(p.label)
for (const file of ['lightning', 'water']) for (const [, label] of raw(`hiyuki-twin/${file}.bin.gz`).toString('utf8').matchAll(/"label":\s*("[^"]+")/g)) labels.add(JSON.parse(label))
for (const file of ['acting', 'gait']) for (const e of JSON.parse(raw(`hiyuki-performance/${file}.json.gz`))) labels.add(e.label).add(e.group)

const words = readFileSync(at('hiyuki-words.ts'), 'utf8')
const missing = [...labels].filter((l) => !words.includes(`${JSON.stringify(l)}: "`))
assert.ok(labels.size > 90, `only ${labels.size} names read`)
assert.deepEqual(missing, [], 'names with no English')
console.log(`clip-words: ${labels.size} names, all with English`)
