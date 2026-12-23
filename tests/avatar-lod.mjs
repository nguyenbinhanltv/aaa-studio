// The shared ending of a finished character (pipelines/avatar/lod.mjs, docs/planning/character-sources.md round 4). Node
// only: no browser, no Blender, no service. The model is packages/avatar/sample-vrm.mjs with every triangle cut in 64
// (19,968 triangles), so there is something to reduce.
//   levels    three packed GLB and a report: the triangles asked for, the same bones, draw calls and expression names
//   exact     every vertex of a lower level is one of the model's, with its own weights, UV and shapes
//   shapes    three-vrm opens the packed files: a blink moves lod2 as far as the model; "happy" moves lod1, not lod2
//   table     a level that lost its outline or its range fails its row, and the report
//   command   the tool on a file: exit 0 and the table; exit 1 when a row fails; exit 2 without --out
//   node tests/avatar-lod.mjs
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { VRMLoaderPlugin } from '@pixiv/three-vrm'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { LIMITS, makeLevels, readGLB, table, writeGLB } from '../pipelines/avatar/lod.mjs'

globalThis.self ??= globalThis
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }

/** The values of an accessor of an unpacked GLB (sample-vrm.mjs writes no strides and no sparse parts but for zeros). */
function read({ json, bin }, i) {
  const a = json.accessors[i], T = TYPES[a.componentType], n = a.count * WIDTH[a.type]
  if (a.bufferView === undefined) return new T(n)
  const at = (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0)
  return new T(new Uint8Array(bin.subarray(at, at + n * T.BYTES_PER_ELEMENT)).buffer)
}
/** The VRM with every triangle cut in 4, `times` over: numbers halfway, weights of the first corner. */
function dense(bytes, times) {
  const src = readGLB(bytes), json = structuredClone(src.json), parts = [], views = [], accessors = []
  let at = 0
  const put = (data, like) => {
    const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = (4 - (b.length % 4)) % 4, w = WIDTH[like.type]
    views.push({ buffer: 0, byteOffset: at, byteLength: b.length })
    parts.push(b, Buffer.alloc(pad))
    at += b.length + pad
    const a = { bufferView: views.length - 1, componentType: like.componentType, count: data.length / w, type: like.type }
    if (like.min) for (const [k, f] of [['min', Math.min], ['max', Math.max]]) a[k] = Array.from({ length: w }, (_, c) => { let v = data[c]; for (let i = c; i < data.length; i += w) v = f(v, data[i]); return v })
    return accessors.push(a) - 1
  }
  const zero = { min: 1 }
  for (const m of json.meshes)
    for (const p of m.primitives) {
      const all = [p.attributes, ...(p.targets ?? [])].flatMap((o) => Object.entries(o).map(([name, i]) => ({ o, name, like: { ...zero, ...src.json.accessors[i], min: name === 'POSITION' }, v: [...read(src, i)] })))
      let index = [...read(src, p.indices)]
      for (let t = 0; t < times; t++) {
        const mid = new Map(), next = []
        const half = (a, b) => {
          const k = a < b ? a + '_' + b : b + '_' + a
          if (!mid.has(k)) {
            mid.set(k, all[0].v.length / WIDTH[all[0].like.type])
            for (const c of all) { const w = WIDTH[c.like.type]; for (let i = 0; i < w; i++) c.v.push(/JOINTS|WEIGHTS/.test(c.name) ? c.v[a * w + i] : (c.v[a * w + i] + c.v[b * w + i]) / 2) }
          }
          return mid.get(k)
        }
        for (let i = 0; i < index.length; i += 3) {
          const [a, b, c] = index.slice(i, i + 3), x = half(a, b), y = half(b, c), z = half(c, a)
          next.push(a, x, z, x, b, y, z, y, c, x, y, z)
        }
        index = next
      }
      for (const c of all) c.o[c.name] = put(TYPES[c.like.componentType].from(c.v), c.like)
      p.indices = put(Uint32Array.from(index), { componentType: 5125, type: 'SCALAR' })
    }
  json.skins.forEach((s, i) => (s.inverseBindMatrices = put(read(src, src.json.skins[i].inverseBindMatrices), { componentType: 5126, type: 'MAT4' })))
  Object.assign(json, { accessors, bufferViews: views, buffers: [{ byteLength: at }] })
  return writeGLB(json, Buffer.concat(parts))
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-lod-'))
try {
  const model = dense(sampleVRM({ name: 'Mẫu' }), 3)
  const limits = { ...LIMITS, lod1: [4000, 6000], lod2: [1000, 2000] }
  const out = path.join(tmp, 'levels')

  // ---- levels
  const r = await makeLevels(model, out, { lod1: 6000, lod2: 2000, images: false, limits })
  assert.equal(r.passed, true, JSON.stringify(r.rows.filter((x) => !x.passed.every(Boolean))))
  assert.equal(r.levels[0].triangles, 19968)
  assert.deepEqual(r.levels.map((l) => l.distance), [0, 6, 15])
  for (const key of ['bones', 'drawCalls', 'expressions']) assert.deepEqual(r.levels.map((l) => l[key]), Array(3).fill(r.levels[0][key]), key)
  assert.deepEqual(r.levels.map((l) => l.working), [13, 13, 8], 'lod2 keeps the blink and mouth expressions')
  assert.deepEqual(fs.readdirSync(out).sort(), ['lod0.glb', 'lod1.glb', 'lod2.glb', 'report.json'])
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')), JSON.parse(JSON.stringify(r)))

  // ---- exact and shapes, read as the game would: packed files through GLTFLoader and three-vrm
  const open = async (bytes) => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    loader.register((p) => new VRMLoaderPlugin(p))
    const vrm = (await loader.parseAsync(new Uint8Array(bytes).buffer, '')).userData.vrm
    const meshes = []
    vrm.scene.traverse((o) => o.isSkinnedMesh && meshes.push(o))
    return { vrm, meshes }
  }
  const [full, near, far] = await Promise.all([open(model), open(fs.readFileSync(path.join(out, 'lod1.glb'))), open(fs.readFileSync(path.join(out, 'lod2.glb')))])
  const rows = (m, shapes) => {
    const g = m.geometry, cols = ['position', 'uv', 'skinIndex', 'skinWeight'].map((k) => g.attributes[k]).filter(Boolean)
    cols.push(...(g.morphAttributes.position ?? []).filter((_, i) => !shapes || shapes.includes(i)))
    return Array.from({ length: g.attributes.position.count }, (_, i) => cols.map((c) => Array.from({ length: c.itemSize }, (_, k) => c.getComponent(i, k).toPrecision(6)).join()).join('|'))
  }
  for (const [name, level] of [['lod1', near], ['lod2', far]]) {
    assert.equal(level.meshes.length, full.meshes.length, name + ': the same meshes, in order')
    level.meshes.forEach((m, i) => {
      const known = new Set(rows(full.meshes[i], m.userData.lodShapes))
      assert.ok(rows(m).every((x) => known.has(x)), `${name}: every vertex of mesh ${i} is the model's own`)
      assert.equal(m.skeleton.bones.length, full.meshes[i].skeleton.bones.length)
    })
  }
  const moves = ({ vrm, meshes }, name) => {
    vrm.expressionManager.resetValues()
    vrm.expressionManager.setValue(name, 1)
    vrm.expressionManager.update()
    let most = 0
    for (const m of meshes) (m.geometry.morphAttributes.position ?? []).forEach((a, k) => { const w = m.morphTargetInfluences[k]; if (w) for (let i = 0; i < a.count; i++) most = Math.max(most, w * Math.hypot(a.getX(i), a.getY(i), a.getZ(i))) })
    return most
  }
  for (const name of ['blink', 'aa']) for (const level of [near, far]) assert.ok(moves(full, name) > 0 && Math.abs(moves(level, name) - moves(full, name)) < 1e-6, name)
  assert.ok(Math.abs(moves(near, 'happy') - moves(full, 'happy')) < 1e-6 && moves(full, 'happy') > 0)
  assert.equal(moves(far, 'happy'), 0, 'lod2 has no happy shape')
  assert.ok(far.vrm.expressionManager.getExpression('happy'), 'but the name is there')

  // ---- table
  const bad = structuredClone(r.levels)
  bad[2].outline[3] = 0.9
  bad[1].triangles = 7000
  bad[1].bones--
  assert.deepEqual(table(bad, limits).filter((x) => !x.passed.every(Boolean)).map((x) => [x.name, x.passed]), [
    ['triangles', [true, false, true]],
    ['bones (same skeleton)', [true, false, true]],
    ['outline against lod0, worst of 8', [true, true, false]],
  ])

  // ---- command
  const file = path.join(tmp, 'model.vrm')
  fs.writeFileSync(file, model)
  const run = (...a) => spawnSync(process.execPath, ['pipelines/avatar/lod.mjs', file, '--no-images', ...a], { cwd: path.resolve(import.meta.dirname, '..'), encoding: 'utf8' })
  const good = run('--out', path.join(tmp, 'a'), '--lod2', '10000', '--lod1', '14000')
  assert.equal(good.status, 1, 'under 20,000 triangles there is no level 1 in range: the table says so')
  assert.match(good.stdout, /triangles.*✗/)
  assert.equal(run().status, 2)
  console.log('avatar-lod OK', r.levels.map((l) => l.triangles).join(' → '), 'triangles, worst outline', Math.min(...r.levels[2].outline))
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
