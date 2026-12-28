// The numbers of the chain of a set of moves: how long it is, when its blows land and which move lies where. The Studio's list shows
// them before anything is worked out, so they stand in a file beside the set.
//   node tools/motion/chain.mjs            says whether the files are as the sets and their texts are now
//   node tools/motion/chain.mjs --write    writes them anew, after a text of a move or a set changed
// The presses of a chain stand in its file and are kept. The numbers are read on the grey figure; tests/motion-set.mjs asks them on
// every body.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const here = (path) => fileURLToPath(new URL(`../../packages/animation/${path}`, import.meta.url))
const made = await build({ entryPoints: [here('gate/set.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const { chainOf, dressed, figure, library, pinned, SWORD_SET } = await import('data:text/javascript;base64,' + Buffer.from(made.outputFiles[0].contents).toString('base64'))
/** The sets, by the name of the file in packages/animation/shelf. */
const SETS = { 'sword-set': SWORD_SET }

/** Each list on one line, and each part of the chain. */
const line = (value) => JSON.stringify(value).replaceAll(',', ', ').replaceAll('":', '": ')
const written = (numbers) =>
  `{\n${Object.entries(numbers)
    .map(([name, value]) => `  "${name}": ${name === 'parts' ? `[\n${value.map((part) => `    ${line(part)}`).join(',\n')}\n  ]` : line(value)}`)
    .join(',\n')}\n}\n`

const body = dressed(figure()), motionOf = library(body)
for (const [name, set] of Object.entries(SETS)) {
  const file = here(`shelf/${name}.json`), had = readFileSync(file, 'utf8'), { presses } = JSON.parse(had)
  const now = written(pinned(chainOf(set, body, motionOf, presses), presses)), same = now === had
  if (process.argv.includes('--write')) writeFileSync(file, now)
  else if (!same) process.exitCode = 1
  console.log(`[motion-chain] ${name}: ${same ? 'as it was' : process.argv.includes('--write') ? 'written anew' : 'the file is not as the set is now: node tools/motion/chain.mjs --write'}\n${now.trimEnd()}`)
}
