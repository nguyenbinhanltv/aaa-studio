// Studio Demo sets no scene's render callbacks (they belong to the Studio's registry, apps/studio/renderhooks.ts); the
// objects of its own that have one are listed here. tests/studio-render-hooks.mjs is the same check for the Studio.
//   node projects/studio-demo/tests/boundary-render-hooks.mjs
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { scan } from '../../../tests/lib/object-hooks.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const OBJECT_HOOKS = {
  'projects/studio-demo/content/effects/hiyuki-combat/effects.mjs': ['ring'], // a ring that faces the camera
  'projects/studio-demo/content/effects/hiyuki-water/water.mjs': ['mist'], // mist that reads the renderer's size
  'projects/studio-demo/pipelines/hiyuki-student10/review-r1.mjs': ['shoe'], // an offline review script
  'projects/studio-demo/studio/avatar.ts': ['floor'], // a one-shot hook on the VRM disc
  'projects/studio-demo/tests/browser/hiyuki-versions.mjs': ['o'], // counts how often the meshes of her skill are drawn
}
const { found, seen } = scan(root, ['projects/studio-demo'], { allowed: OBJECT_HOOKS, except: ['projects/studio-demo/tests/boundary-render-hooks.mjs'] })
assert.deepEqual(found, [], 'render callbacks set by an object that is not listed')
assert.deepEqual(seen.sort(), Object.keys(OBJECT_HOOKS).sort(), 'a listed object hook file is gone: update OBJECT_HOOKS')
console.log(`render hooks: ${seen.length} files with an object hook of their own, no scene callback`)
