// The Motion library as data, for what knows no solver: the local API, the agents' tools and a hosted Studio read each motion's
// names, its length and its text from apps/api/motion-library.json, and which motions come with a set of moves. The shelves (packages/animation/shelf) stay the source.
//   node tools/motion/texts.mjs           compare: exit 1 and name what differs
//   node tools/motion/texts.mjs --write   write the file, after a motion came to a shelf
// It bundles the shelves in memory and needs no browser. tests/motion-gate.mjs writes the tags first (tags.json).
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), FILE = ROOT + 'apps/api/motion-library.json'
const entry = `
export { revisionOf } from './identity'
export { BASE } from './shelf/base'
export { POSES } from './shelf/poses'
export { SWORDPLAY } from './shelf/sword'
export { SWORD_SET } from './shelf/sword-set'
export { default as chained } from './shelf/sword-set.json'
export { GROUPS } from './shelf/groups'
export { STAND } from './shelf/stand'
export { TAGS } from './tags'
export { FPS, timesOf } from './clip'
export { default as tags } from './shelf/tags.json'`
const { outputFiles } = await build({ stdin: { contents: entry, resolveDir: ROOT + 'packages/animation' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const { revisionOf, BASE, POSES, SWORDPLAY, SWORD_SET, chained, GROUPS, STAND, TAGS, FPS, timesOf, tags } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))

/** A pose with every part of it: a trunk that a shelf says nothing of is straight, and not as in standing. */
const full = (pose) => ({ hips: pose.hips, pelvis: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], ...pose })
const held = (is) => ({ ...is, pose: full(is.pose) })
const textOf = (is) => ('gait' in is ? is : 'keys' in is ? { ...is, keys: is.keys.map((key) => ({ ...key, pose: full(key.pose) })) } : 'stand' in is ? { ...is, stand: held(is.stand) } : held(is))
const does = (id, lang) => tags[id].map((tag) => TAGS[tag][lang]).join(', ')
const motions = Object.entries({ base: BASE, poses: POSES, sword: SWORDPLAY }).flatMap(([shelf, entries]) =>
  entries.toSorted((a, b) => a.order - b.order).map(({ id, name, is }) => {
    const group = GROUPS[shelf].find((g) => g.has.includes(id)).name
    return { id, name: name.en, nameVi: name.vi, group: group.en, groupVi: group.vi, about: does(id, 'en'), aboutVi: does(id, 'vi'), fps: FPS, frames: timesOf(is).frames, ...(shelf === 'base' && { base: true }), text: textOf(is) }
  }),
)
/** A set of moves, whose clip is its chain. */
const sets = [SWORD_SET].map(({ id, name, stance, moves }) => {
  const come = [...new Set([stance, ...Object.values(moves).map(({ motion }) => motion)])]
  return { id, name: name.en, nameVi: name.vi, group: 'Movesets', groupVi: 'Bộ chiêu', about: `a set of ${come.length} moves; its clip plays three attacks in a row`, aboutVi: `một bộ ${come.length} chiêu; clip của nó phát ba lần chém liền nhau`, fps: FPS, frames: chained.frames, moves: come, hits: chained.hits }
})
const now = `{\n"stand": ${JSON.stringify(full(STAND))},\n"motions": [\n${motions.map((m) => JSON.stringify(m)).join(',\n')}\n],\n"sets": [\n${sets.map((s) => JSON.stringify(s)).join(',\n')}\n]\n}\n`

// A canonical text may have explicit defaults where the artist left fields out. The editor binds the original.
const originsFile = ROOT + 'packages/animation/motion-origins.json'
const origins = JSON.stringify(Object.fromEntries([...BASE, ...POSES, ...SWORDPLAY].map(({ id, is }) => [id, revisionOf(JSON.stringify(is))])), null, 2) + '\n'
if (process.argv.includes('--write')) {
  writeFileSync(originsFile, origins)
  writeFileSync(FILE, now)
  console.log(`[motion-texts] ${motions.length} motions, ${sets.length} set, ${Math.round(now.length / 1000)} kB`)
} else {
  const was = readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n').split('\n'), lines = now.split('\n')
  const odd = [...new Set([...lines.filter((l) => !was.includes(l)), ...was.filter((l) => !lines.includes(l))].map((l) => /^\{"id":"([^"]+)"/.exec(l)?.[1] ?? l.slice(0, 60)))]
  if (odd.length || was.length !== lines.length || readFileSync(originsFile, 'utf8').replaceAll('\r\n', '\n') !== origins) {
    console.error(`[motion-texts] apps/api/motion-library.json is not what the shelves say: ${odd.join(', ') || 'the order'}. Run node tools/motion/texts.mjs --write`)
    process.exit(1)
  }
  console.log(`[motion-texts] ${motions.length} motions are as the shelves say`)
}
