// The shared VFX code the Studio and the VFX skill both use (packages/vfx: spec.mjs, seek.mjs, frame-sample.mjs) runs
// on its own: copied to a folder with no .agents/ beside it, it imports nothing but its own files, the spec check passes
// the sample spec and catches a break, and the frame check passes the sample effect and catches a stateful one. The
// skill's old paths are the same functions (re-exports). And the VFX library's list of effects cleared for the Studio
// scene comes from the build plugin (virtual:vfx-vendor sceneOk), empty when no project declares "vfx-library". No browser.
//   node tests/e-vfx-shared.mjs
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as T from 'three'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const FILES = ['spec.mjs', 'seek.mjs', 'frame-sample.mjs']

// Declared dependencies only: no import at all, or one of these files.
for (const f of FILES) {
  const text = readFileSync(join(root, 'packages/vfx', f), 'utf8')
  for (const m of text.matchAll(/(?:^|\n)\s*(?:import|export)[^'"\n]*from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']/g))
    assert.ok(FILES.includes((m[1] ?? m[2]).replace(/^\.\//, '')), `${f} imports ${m[1] ?? m[2]}`)
}

const dir = mkdtempSync(join(tmpdir(), 'e-vfx-shared-'))
try {
  for (const f of FILES) copyFileSync(join(root, 'packages/vfx', f), join(dir, f))
  const at = (f) => pathToFileURL(join(dir, f)).href
  const spec = await import(at('spec.mjs'))
  const seek = await import(at('seek.mjs'))
  const sample = await import(at('frame-sample.mjs'))

  const good = JSON.parse(readFileSync(join(root, 'tests/fixtures/e/spec.json'), 'utf8'))
  assert.deepEqual(spec.check(good), { layers: 3, errors: [] })
  const bad = structuredClone(good)
  bad.layers[0].end = 5
  assert.ok(spec.check(bad).errors.some((e) => e.includes('birth <= peak <= end')))
  assert.throws(() => spec.check([]), /JSON object/)

  assert.deepEqual(seek.check(T, () => sample.create(T, { impact: 40 })).errors, [])
  const stateful = () => {
    const fx = sample.create(T, { impact: 40 }), step = fx.seek
    let calls = 0
    fx.seek = (f, s) => { step(f, s); fx.root.position.x = ++calls; return fx }
    return fx
  }
  assert.ok(seek.check(T, stateful).errors.some((e) => e.includes('differ')))
} finally {
  rmSync(dir, { recursive: true, force: true })
}

// The skill's old paths re-export the package (until the Studio has switched its imports).
const pkg = (f) => import(pathToFileURL(join(root, 'packages/vfx', f)).href)
const skill = (f) => import(pathToFileURL(join(root, '.agents/skills/aaa-combat-vfx', f)).href)
assert.equal((await skill('scripts/spec-core.mjs')).check, (await pkg('spec.mjs')).check)
assert.equal((await skill('scripts/seek-core.mjs')).check, (await pkg('seek.mjs')).check)
assert.equal((await skill('assets/effect.sample.mjs')).create, (await pkg('frame-sample.mjs')).create)

// The effects cleared for the Studio scene through the build plugin, not by importing a file of tools/.
const { vfxVendor } = await import(pathToFileURL(join(root, 'tools/vite-vfx-vendor.ts')).href)
const moduleOf = async (plugin) => import('data:text/javascript,' + encodeURIComponent(plugin.load('\0virtual:vfx-vendor')))
const on = vfxVendor(true)
on.configResolved({ command: 'build', root })
const full = await moduleOf(on)
const sceneOk = JSON.parse(readFileSync(join(root, 'tools/studio/vfx-scene-ok.json'), 'utf8'))
assert.deepEqual(full.sceneOk.ok, sceneOk.ok)
const empty = await moduleOf(vfxVendor(false))
assert.deepEqual([empty.catalog, empty.sceneOk.ok], [[], []])
console.log(`e-vfx-shared: packages/vfx runs without .agents/, the skill re-exports it, ${full.sceneOk.ok.length} scene effects from the plugin`)
