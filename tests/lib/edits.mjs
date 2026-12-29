import { animation, of } from './animation.mjs'

export const library = () => animation('edit', 'identity', 'evaluate', 'timing', 'pins', 'solve', 'human')
export function fixture(lib, name = 'wave-1', shape = 'figure') {
  const body = lib.dressed(lib.BODIES[shape]())
  const source = of(lib, body, name)
  const edit = {
    version: 1, id: 'edit-abcdef00', name: 'Trial', item: 'figure', source: { clip: name, hash: lib.revisionOf(name) },
    rig: lib.rigOfEdit(body), fps: 60, duration: (source.frames.length - 1) / 60, scope: 'private', layers: [], pins: [], clock: [], grips: [],
  }
  return { body, source, edit }
}
