// The motion of a person out of a file of another program (.fbx, .glb, .gltf), as a VRM animation (.vrma): what the Studio makes of
// one that is dropped on its page, without a page. give_motion starts it for a file in the inbox (apps/mcp/foreign.ts).
//   node tools/motion/vrma.mjs <file> <out.vrma> [--clip <name>]
// Says as JSON the clip that was taken and what the file says of its maker; or, with exit code 3, in words why it is no motion.
// A VRM animation is copied as it came. Nothing is asked of the network: a file that needs others beside it is refused.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'

const { values: { clip: asked }, positionals: [file, out] } = parseArgs({ allowPositionals: true, options: { clip: { type: 'string' } } })
if (!file || !out) {
  console.error('usage: node tools/motion/vrma.mjs <file> <out.vrma> [--clip <name>]')
  process.exit(2)
}
// Whoever reads the answer gets it alone: the readers of three.js say on the same line what they do not like.
for (const say of ['log', 'info', 'warn', 'debug']) console[say] = () => {}

const NOT = {
  format: 'it is no .vrma, .fbx, .glb or .gltf',
  broken: 'the file is damaged',
  clip: 'no bone of a person moves in it',
  long: 'it is longer than a motion may be',
  parts: 'a part of it lies in another file beside it. Save it as one .glb',
  big: 'the file is too large',
  rest: 'it does not say how its skeleton rests. Export it again together with the character\'s mesh, or as .glb',
}
const refuse = (why) => (console.error(why), process.exit(3))
const refusal = ({ refused, missing }) => refuse(`${basename(file)} holds no motion for a character: ${NOT[refused] ?? `its skeleton is not a person's${missing.length ? `, it lacks ${missing.slice(0, 5).join(', ')}` : ''}`}.`)

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const made = await build({
  stdin: { contents: 'export { openFile } from "./packages/animation/open"; export { fileOf } from "./packages/animation/file"', resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
})
const { openFile, fileOf } = await import('data:text/javascript;base64,' + Buffer.from(made.outputFiles[0].contents).toString('base64'))

const bytes = readFileSync(file), is = await openFile(new Uint8Array(bytes))
if ('refused' in is) refusal(is)
const names = is.clips.map(({ name }, i) => name || String(i + 1)), listed = names.map((n) => JSON.stringify(n)).join(', ')
const at = asked === undefined ? 0 : names.findIndex((n) => n.normalize() === asked.normalize())
if (at < 0) refuse(`${basename(file)} has no clip ${JSON.stringify(asked)}: ${listed}.`)
if (asked === undefined && names.length > 1) refuse(`${basename(file)} holds ${names.length} clips: ${listed}. Name one: ${JSON.stringify(`${basename(file)}:${names[1]}`)}.`)
const motion = is.vrma ? undefined : is.read(at)
if (motion && 'refused' in motion) refusal(motion)
const stem = basename(file).replace(/\.[^.]+$/, '')
// What the clip is called says little when it is the only one: mostly the program that made it.
const name = names.length > 1 ? names[at] : stem
writeFileSync(out, motion ? fileOf(motion.recorded, { ...motion.notes, of: { clip: is.clips[at].name || name, sha256: createHash('sha256').update(bytes).digest('hex') } }) : bytes)
process.stdout.write(JSON.stringify({ name, seconds: is.clips[at].seconds, credit: is.credit }) + '\n')
