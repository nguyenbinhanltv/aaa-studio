// node projects/studio-demo/pipelines/ta-hoi-yen/export-xuyen-vu.mjs <output folder> (Node 24)
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3, Vector3 } from 'three'
import assert from 'node:assert/strict'
import { xuyenVu } from '../../content/weapons/xuyen-vu.ts'

const out = process.argv[2]
if (!out) throw Error('Supply the output folder')
mkdirSync(out, { recursive: true })
// GLTFExporter only needs this Blob adapter for untextured binary GLB in Node.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
async function save(name, obj) {
  const bytes = await new GLTFExporter().parseAsync(obj, { binary: true, trs: true })
  const { scene } = await new GLTFLoader().parseAsync(bytes, '')
  const root = scene.getObjectByName(obj.name)
  assert(root)
  const box = new Box3().setFromObject(root, true)
  const size = box.getSize(new Vector3())
  let triangles = 0
  root.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry
    for (const key of ['position', 'color', 'normal', 'uv']) assert(g.attributes[key].array.every(Number.isFinite))
    triangles += g.index.count / 3
  })
  assert(triangles > 0)
  writeFileSync(join(out, name + '.glb'), new Uint8Array(bytes))
  console.log(name, triangles, 'triangles, dimensions in mm:', size.toArray().map(n => Math.round(n * 1000)))
  return root
}

const { sword, saya } = xuyenVu()
const katana = await save('Xuyen-Vu', sword)
const sheath = await save('Xuyen-Vu-Saya', saya)
const height = (o) => new Box3().setFromObject(o, true).getSize(new Vector3()).y
assert(Math.abs(height(katana) - 1.32) < .0001)
assert(height(sheath) > 1)
for (const [name, y] of Object.entries({ Weapon_Base: 0, Weapon_Tip: 1, Hand_R: -.075, Hand_L: -.235 })) {
  assert(Math.abs(katana.getObjectByName('Socket_' + name).position.y - y) < .00001)
}
// Check every section against the actual inner wall, including the habaki.
// Cast from the bore axis to a surface sample; the first hit must lie beyond the sample.
const { Raycaster, DoubleSide } = await import('three')
sheath.material.side = DoubleSide
const ray = new Raycaster(), axis = new Vector3(), p = new Vector3(), d = new Vector3()
let minGap = Infinity
for (const name of ['XuyenVu_Steel', 'XuyenVu_Mounts']) {
  const positions = katana.getObjectByName(name).geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i)
    if (p.y < .0011) continue
    axis.set(.085 * p.y * (.75 - p.y), p.y, 0)
    d.subVectors(p, axis)
    const length = d.length()
    if (!length) continue
    ray.set(axis, d.normalize())
    const hit = ray.intersectObject(sheath, false)[0]
    assert(hit, 'Open bore near ' + p.toArray())
    minGap = Math.min(minGap, hit.distance - length)
  }
}
console.log('Minimum sampled radial gap (mm):', (minGap * 1000).toFixed(3))
assert(minGap > .0002, 'Blade or collar intersects the sheath')
