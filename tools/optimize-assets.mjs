// Cleanup stage 2: shrink shipped assets in public/assets without changing how they look.
//   node tools/optimize-assets.mjs            compress every target that is not yet compressed
//   node tools/optimize-assets.mjs --check    list targets and whether they are compressed
//   node tools/optimize-assets.mjs --remove   put the originals back from the backup
// Re-run it after a Blender pipeline re-exports one of these files: it only touches files that
// still have no WebP. Originals are kept once, in work/kit/backup-cleanup-2/ (first run wins).
// Geometry is never touched: shaders read raw metre positions and custom attributes
// (weaponkit.ts, qingswarm.ts),
// and meshopt's position quantization or gltfpack would silently break them.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = path.join(root, 'public/assets')
const raw = path.join(root, 'assets/raw')
const backup = path.join(root, 'work/kit/backup-cleanup-2')
const tmp = path.join(root, 'work/cleanup/tmp')
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

// GLBs: WebP for colour textures only (normal and data maps stay as they are).
const GLBS = [
  'weapons/qingxiao_jian.glb',
  // cleanup loop r5: the fox's two bodies each carry the same 1.2 MB JPEG base colour
  'boss_fox/boss_fox.glb',
  'boss_fox/boss_fox_colossal.glb',
]
// Flipbooks: the PNG sources live in assets/raw (tools/bake_flipbooks.py writes them there, outside the build);
// the lossless WebP goes to public/assets, which is what impact.ts loads.
const IMAGES = [
  'vfx/flipbook_havoc_ink.png',
  'vfx/flipbook_energy_slash.png',
  'vfx/flipbook_frequency_arcs.png',
  'vfx/flipbook_impact_burst.png',
  'vfx/ripple_normal.png',
]

const mode = process.argv[2] || ''
const gt = (...args) => execFileSync(npx, ['-y', '@gltf-transform/cli', ...args], { stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' }).toString()
const jsonOf = (file) => {
  const buf = fs.readFileSync(file)
  return buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')
}
const isDone = (file) => jsonOf(file).includes('EXT_texture_webp')
const kb = (n) => (n / 1024).toFixed(0) + ' KB'

fs.mkdirSync(backup, { recursive: true })
fs.mkdirSync(tmp, { recursive: true })

if (mode === '--remove') {
  for (const rel of GLBS) {
    const b = path.join(backup, rel)
    if (!fs.existsSync(b)) continue
    // A pipeline may have re-exported the file since: only undo our own compressed copy.
    if (rel.endsWith('.glb') && !isDone(path.join(pub, rel))) { console.log('left alone (re-exported since)', rel); continue }
    fs.copyFileSync(b, path.join(pub, rel)); console.log('restored', rel)
  }
  process.exit(0) // the flipbook WebP files stay: the game has no other copy
}

// Optional: only these targets, e.g. `node tools/optimize-assets.mjs weapons/qingxiao_jian.glb vfx/`
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const picked = (rel) => !only.length || only.some((o) => rel.startsWith(o))
let before = 0, after = 0
for (const rel of GLBS.filter(picked)) {
  const file = path.join(pub, rel)
  if (!fs.existsSync(file)) { console.log('missing', rel); continue }
  const done = isDone(file)
  if (mode === '--check') { console.log(done ? 'compressed' : 'original  ', rel, kb(fs.statSync(file).size)); continue }
  if (done) { console.log('skip (already WebP)', rel); continue }
  const b = path.join(backup, rel)
  fs.mkdirSync(path.dirname(b), { recursive: true })
  if (!fs.existsSync(b)) fs.copyFileSync(file, b)
  const c = path.join(tmp, path.basename(rel, '.glb') + '.c.glb')
  gt('webp', file, c, '--slots', '{baseColorTexture,emissiveTexture}', '--quality', '90')
  // A meshopt-packed original would come back with its geometry and animation unpacked (larger):
  // keep the original's binary chunk byte for byte and splice in only the WebP images.
  if (jsonOf(file).includes('EXT_meshopt_compression')) {
    const sp = c.replace(/\.c\.glb$/, '.s.glb')
    execFileSync('python', [path.join(root, 'tools/glb-splice-images.py'), file, c, sp], { stdio: 'inherit' })
    fs.renameSync(sp, c)
  }
  const s0 = fs.statSync(file).size, s1 = fs.statSync(c).size
  before += s0; after += s1
  fs.copyFileSync(c, file)
  fs.rmSync(c)
  console.log('compressed', rel, kb(s0), '->', kb(s1))
}
for (const rel of IMAGES.filter(picked)) {
  const file = path.join(raw, rel)
  const out = path.join(pub, rel).replace(/\.png$/, '.webp')
  if (!fs.existsSync(file)) { console.log('missing source', path.relative(root, file)); continue }
  // current = the WebP exists and is not older than its PNG source
  const current = fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(file).mtimeMs
  if (mode === '--check') { console.log(current ? 'webp ready' : 'webp stale', rel); continue }
  if (current) { console.log('skip (webp is current)', rel); continue }
  // lossless WebP (Pillow): same pixels as the PNG, alpha edges untouched
  execFileSync('python', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], "WEBP", lossless=True, quality=100, method=6)', file, out], { stdio: 'inherit' })
  const s0 = fs.statSync(file).size, s1 = fs.statSync(out).size
  console.log('webp', rel, kb(s0), '->', kb(s1))
}
if (mode !== '--check') console.log('total', kb(before), '->', kb(after))
