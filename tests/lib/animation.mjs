// Bundle just the production modules a numerical check uses. Keep Three in the same module for all the fixtures.
import { build } from 'esbuild'
import { createHash } from 'node:crypto'

export async function animation(...modules) {
  const contents = [
    'export * as T from "three"',
    'export { BODIES, dressed, figure, SHELVES } from "./packages/animation/gate/index"',
    'export { foreign, sourceOf } from "./packages/animation/gate/given"',
    ...['clip', 'file', 'recorded', 'transfer', ...modules].map((name) => 'export * from "./packages/animation/' + name + '"'),
  ].join('\n')
  const { outputFiles } = await build({ stdin: { contents, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error' })
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
}

export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
export const privateNotes = { rights: { scope: 'private', author: 'Studio test', source: '', licence: '' } }
export const entryOf = (lib, id) => Object.values(lib.SHELVES).flat().find((entry) => entry.id === id)
export const of = (lib, body, id) => lib.motionOf(entryOf(lib, id).is, body)
export const ends = ['hips', 'head', 'leftFoot', 'rightFoot', 'leftHand', 'rightHand']

/** Compare the actual paths, the mixer input, the frame-accurate events and the file independently. */
export function fingerprint(lib, body, id, motion) {
  const { frames, ...events } = motion
  const hash = (x) => digest(JSON.stringify(x))
  const clip = lib.clipOf(id, motion, body)
  return {
    frames: frames.length,
    events: hash(events),
    paths: hash(frames.map(({ at }) => ends.map((bone) => at.get(bone).toArray().map((v) => Math.round(v * 1e6))))),
    tracks: hash(clip.tracks.map((track) => [track.name, Array.from(track.times), Array.from(track.values)])),
    file: digest(lib.fileOf(lib.recordingOf(motion, body), privateNotes)),
  }
}
