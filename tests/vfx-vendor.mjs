// The third-party reference effects (Studio v2 V3: the 100 of 00GameDevs, and Eteru's engine with its presets) and the
// 66 material samples (V9): byte for byte, licensed, moved unchanged, and kept out of the build. No browser. In the gate after the build:
//   node tests/vfx-vendor.mjs [buildDir]      (default DIST; without a build only the files are checked)
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installed } from './lib/demo-url.mjs'
import { against } from './lib/frozen.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dir = join(root, 'vendor/00gamedevs')
const COUNT = 100, BYTES = 42296754
// three-core-*.js + webgl-*.js at the V0 baseline (docs/operations/verification.md), and V3's ceiling for the mask chunks' cost.
const V0_THREE = 246602 + 331189
const CEILING = 160000

// ---- The files
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
const files = readdirSync(dir).filter((f) => f.endsWith('.js'))
assert.equal(files.length, COUNT, 'vendor/00gamedevs holds ' + files.length + ' .js files')
assert.equal(manifest.assets.length, COUNT, 'manifest.json lists ' + manifest.assets.length)
let total = 0
for (const e of manifest.assets) {
  const bytes = readFileSync(join(dir, e.id + '.js'))
  total += bytes.length
  assert.equal(createHash('sha256').update(bytes).digest('hex'), e.sha256, e.id + '.js does not match manifest.json')
  assert(bytes.includes('The MIT License'), e.id + '.js lost its MIT notice')
  assert(bytes.includes('__vfxModule'), e.id + '.js: no __vfxModule (the marker the build check looks for)')
}
assert.equal(total, BYTES, `the ${COUNT} files total ` + total + ' bytes')
assert(readFileSync(join(dir, '.gitattributes'), 'utf8').includes('*.js -text'), '.gitattributes keeps the files out of line-ending conversion')
assert(existsSync(join(root, 'vendor/README.md')), 'vendor/README.md')
console.log(`${COUNT} files, ${total} bytes, every sha256 and MIT notice as in manifest.json`)
// The material samples: their manifest's sha256 for each and for shared.js (tests/vfx-materials.mjs checks the rest).
const mats = join(root, 'vendor/00gamedevs-materials')
const sample = JSON.parse(readFileSync(join(mats, 'manifest.json'), 'utf8'))
const sha = (f) => createHash('sha256').update(readFileSync(join(mats, f))).digest('hex')
assert.equal(sample.assets.length, 66)
assert.equal(readdirSync(mats).length, 70, 'vendor/00gamedevs-materials: 66 samples, shared.js, two JSON files, .gitattributes')
assert.equal(sha('shared.js'), sample.sharedSHA256, 'shared.js does not match sharedSHA256')
for (const e of sample.assets) assert.equal(sha(e.id + '.js'), e.sha256, e.id + '.js does not match its manifest')
console.log('66 material samples and shared.js as in their manifest.json')
// Eteru-ThreeJS-VFX (Apache-2.0): the module as its author publishes it, the licence and the notice, 120 presets of numbers
// and words; what a page is served is that module with its placeholder filled and a line that says so.
{
  const eteru = join(root, 'vendor/eteru')
  const list = JSON.parse(readFileSync(join(eteru, 'manifest.json'), 'utf8'))
  assert.deepEqual(readdirSync(eteru).sort(), ['.gitattributes', 'LICENSE', 'NOTICE', 'THIRD_PARTY.md', 'effect.mjs', 'manifest.json', 'presets.json'])
  const sum = (f) => createHash('sha256').update(readFileSync(join(eteru, f))).digest('hex')
  for (const [f, was] of [[list.module.file, list.module.sha256], ...Object.entries(list.files)]) assert.equal(sum(f), was, 'vendor/eteru/' + f + ' does not match manifest.json')
  assert.equal(list.license, 'Apache-2.0')
  assert(readFileSync(join(eteru, 'LICENSE'), 'utf8').includes('Version 2.0, January 2004') && readFileSync(join(eteru, 'NOTICE'), 'utf8').startsWith('Eteru-ThreeJS-VFX'), 'the licence and the notice')
  const presets = JSON.parse(readFileSync(join(eteru, 'presets.json'), 'utf8'))
  assert.equal(Object.keys(presets).length, 120)
  assert.doesNotMatch(JSON.stringify(presets), /https?:|=>|function|<\w|__proto__/, 'a preset holds numbers and words only')
  for (const e of list.assets) assert(e.id.startsWith('eteru-') && presets[e.preset] && e.page.endsWith('?fx=' + e.preset), e.id)
  // Its measured cost (tools/studio/vfx-cost.mjs): what is over 2 ms seen close plays in the scene at a lighter level under it,
  // or stays in the room.
  const placed = new Set(JSON.parse(readFileSync(join(root, 'tools/studio/vfx-scene-ok.json'), 'utf8')).ok)
  for (const e of list.assets) {
    assert(e.gpu?.length === 2 && e.gpu[0] <= e.gpu[1], e.id + ': no measured GPU time')
    assert(e.sceneDetail ? e.sceneGpu?.[1] <= 2 : !e.sceneGpu && (e.gpu[1] <= 2 || !placed.has(e.id)), e.id + ': over 2 ms in the scene')
  }
  const { eteruCatalog, vfxVendor } = await import('../tools/vite-vfx-vendor.ts')
  const module = readFileSync(join(eteru, 'effect.mjs'), 'utf8')
  const { served, assets } = eteruCatalog(root)
  const [note, ...rest] = served['effect.mjs'].body.split('\n')
  assert.match(note, /^\/\* AAA Studio: .*otherwise unchanged\. \*\/$/)
  assert.equal(rest.join('\n').replace('"null"', '"__ETERU_THREEJS_VFX_USER_PRESET_853AE3__"').length, module.length)
  assert(!served['effect.mjs'].body.includes('__ETERU_THREEJS_VFX_USER_PRESET_'), 'the placeholder is filled')
  assert.equal(assets.length, list.assets.length)
  // Dev serves the tree's file: the plugin fills it there, and leaves every other module alone.
  const dev = vfxVendor()
  dev.configResolved({ command: 'serve', root })
  assert.equal(dev.transform(module, join(eteru, 'effect.mjs').replaceAll('\\', '/') + '?t=1').code, served['effect.mjs'].body)
  assert.equal(dev.transform('x', join(root, 'apps/studio/vfx/eteru.ts')), undefined)
  console.log(`Eteru ${list.version}: module, licence, notice and 120 presets as in manifest.json; ${assets.length} shown`)
}

// ---- As the library was sealed, but for the files 00GameDevs changed or added since (tests/fixtures/vfx-sealed.json): the
// manifests above are in vendor/ themselves, so a file and its line there changed together show only here. V4's card atlas
// and Eteru, with a manifest of its own, are not of that library.
{
  const { sealed, later, wrong } = against('vendor', /^vendor\/(README\.md$|thumbs\/|eteru\/)/)
  assert.deepEqual(wrong, [], 'vendor/ is not what was sealed, and what 00GameDevs changed since')
  assert.deepEqual([sealed, later], [168, 4], 'the 97 effects, 66 samples and what lies with them; the four files since')
  console.log(`${sealed} files as they were sealed, ${later} of 00GameDevs' later versions`)
}

// ---- Out of the build
const out = process.argv[2] || process.env.DIST
if (out) {
  assert(!existsSync(join(out, 'studio/00gamedevs.html')), 'the build still has studio/00gamedevs.html')
  assert(!existsSync(join(out, 'vendor')) && !existsSync(join(out, 'vfx-vendor')), 'vendor files were copied into the build')
  const assets = readdirSync(join(out, 'assets'))
  const leaked = assets.filter((f) => /\.(js|html)$/.test(f) && /__vfxModule|__ETERU_THREEJS_VFX/.test(readFileSync(join(out, 'assets', f), 'utf8')))
  assert.deepEqual(leaked, [], 'a chunk carries vendor code')
  // No material sample's code either: their files open with shared.js's import or carry 00GameDevs' notice.
  const samples = assets.filter((f) => /\.js$/.test(f) && /createShaderDemo|createGameObject\(/.test(readFileSync(join(out, 'assets', f), 'utf8')))
  assert.deepEqual(samples, [], 'a chunk carries a material sample')
  const html = readFileSync(join(out, 'projects', installed, 'index.html'), 'utf8')
  const map = /<script type="importmap">([^<]+)<\/script>/.exec(html)
  assert(map, 'no import map in index.html')
  assert(html.indexOf('type="importmap"') < html.indexOf('type="module"'), 'the import map is not before the first module script')
  const imports = JSON.parse(map[1]).imports
  for (const spec of ['three', 'three/addons/postprocessing/Pass.js']) assert(imports[spec] && existsSync(join(out, imports[spec])), 'import map: ' + spec)
  const size = (re) => assets.filter((f) => re.test(f)).reduce((n, f) => n + statSync(join(out, 'assets', f)).size, 0)
  const three = size(/^three-core-.*\.js$/) + size(/^webgl-.*\.js$/)
  console.log(`three-core + webgl ${three} B: ${three - V0_THREE >= 0 ? '+' : ''}${three - V0_THREE} B on V0 (ceiling +${CEILING})`)
  assert(three - V0_THREE <= CEILING, 'the mask chunks cost more than 160 KB of three')
  console.log('build: no 00gamedevs.html, no vendor code in a chunk, import map first')
} else console.log('no build given: build checks skipped')
console.log('vfx-vendor passed')
