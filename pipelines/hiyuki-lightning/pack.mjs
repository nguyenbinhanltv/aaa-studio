import { readFileSync, writeFileSync } from 'node:fs'
import { PropertyBinding } from 'three'
import { hits as defaultHits, sample } from '../../projects/studio-demo/content/effects/hiyuki-lightning/score.mjs'

function parse(buf) {
  const stop = 20 + buf.readUInt32LE(12)
  return [JSON.parse(buf.subarray(20, stop)), buf.subarray(stop + 8)]
}
export function pack(src, tracks, root, dir, score = {}) {
  const { hits = defaultHits, clips, focusKeys, blinks, filename = 'Hiyuki-Lightning.glb' } = score
  const [g, base] = parse(src),
    data = [base]
  let length = base.length
  const append = (b) => {
    if (b.length % 4) throw Error('unaligned')
    data.push(b)
    length += b.length
  }
  const index = (name) => g.nodes.findIndex((n) => PropertyBinding.sanitizeNodeName(n.name || '') === name)
  // Embed both props in the working copy so the motion is portable.
  for (const [name, socket] of [
    ['katana', 'katana_gripR'],
    ['saya', 'katana_hipL'],
  ]) {
    const [p, b] = parse(readFileSync(root + name + '.glb'))
    const off = Object.fromEntries(
      Object.keys(p)
        .filter((k) => Array.isArray(p[k]))
        .map((k) => [k, g[k]?.length || 0]),
    )
    for (const v of p.bufferViews) v.byteOffset = (v.byteOffset || 0) + length
    for (const a of p.accessors) a.bufferView += off.bufferViews
    for (const i of p.images) i.bufferView += off.bufferViews
    for (const t of p.textures) {
      t.sampler += off.samplers
      t.extensions.EXT_texture_webp.source += off.images
    }
    for (const m of p.materials) {
      const r = m.pbrMetallicRoughness
      for (const t of [
        m.normalTexture,
        r.baseColorTexture,
        r.metallicRoughnessTexture,
        m.occlusionTexture,
        m.emissiveTexture,
      ])
        if (t) t.index += off.textures
    }
    for (const m of p.meshes)
      for (const q of m.primitives) {
        q.material += off.materials
        q.indices += off.accessors
        for (const k in q.attributes) q.attributes[k] += off.accessors
      }
    for (const k of ['accessors', 'bufferViews', 'images', 'textures', 'samplers', 'materials', 'meshes'])
      g[k].push(...p[k])
    const parent = g.nodes[index(socket)]
    ;(parent.children ??= []).push(g.nodes.length)
    g.nodes.push({ name, mesh: off.meshes, rotation: [Math.SQRT1_2, 0, 0, Math.SQRT1_2] })
    append(b)
  }
  function floats(values, size) {
    const b = Buffer.from(Float32Array.from(values).buffer)
    const bufferView = g.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: b.length }) - 1
    append(b)
    return (
      g.accessors.push({
        bufferView,
        componentType: 5126,
        type: size === 1 ? 'SCALAR' : 'VEC' + size,
        count: values.length / size,
        ...(size === 1 && values[0] === 0 && values.at(-1) > 0
          ? { min: [0], max: [b.readFloatLE(b.length - 4)] }
          : {}),
      }) - 1
    )
  }
  g.animations = []
  for (const [name, start, end] of clips ?? [
    ['Hiyuki_Lightning', 0, 326],
    ['LT01', 0, 51],
    ['LT02', 51, 94],
    ['LT03', 94, 145],
    ['LT04', 145, 326],
  ]) {
    const input = floats(
      Array.from({ length: end - start + 1 }, (_, i) => i / 60),
      1,
    )
    const a = {
      name,
      samplers: [],
      channels: [],
      extras: {
        fps: 60,
        sourceStart: start,
        accents: hits.filter((h) => h >= start && h < end).map((h) => h - start),
      },
    }
    for (const [key, rows] of tracks) {
      const [n, path] = key.split('.'),
        node = index(n)
      if (node < 0) throw Error(n)
      const output = floats(
        rows.slice(start, end + 1).flatMap((q) => q.toArray()),
        path === 'rotation' ? 4 : 3,
      )
      const sampler = a.samplers.push({ input, output, interpolation: 'LINEAR' }) - 1
      a.channels.push({ sampler, target: { node, path } })
    }
    // A held gaze during contact, eyelid recovery between phrases.
    const node = index('Head'),
      names = g.meshes[g.nodes[node].mesh].extras.targetNames
    const facial = []
    for (let f = start; f <= end; f++) {
      const [focus] = sample(
        focusKeys ?? [
          [0, 0.13],
          [28, 0.62],
          [78, 0.54],
          [128, 0.75],
          [155, 0.9],
          [181, 0.64],
          [254, 0.21],
          [326, 0.13],
        ],
        f,
      )
      const blink = Math.max(0, ...(blinks ?? [10, 71, 220, 288]).map((t) => 1 - Math.abs(f - t) / 3.6))
      const breath = Math.max(0, ...hits.map((h) => 1 - Math.abs(f - h - 2) / 7))
      const weights = {
        EA_blink: blink,
        EA_brow_angry: focus,
        EA_angry_eye: focus * 0.44 * (1 - blink),
        EA_aa: breath * 0.22,
        EA_angry_mouth: focus * 0.18,
      }
      for (const n of names) facial.push(weights[n] || 0)
    }
    const sampler = a.samplers.push({ input, output: floats(facial, 1), interpolation: 'LINEAR' }) - 1
    a.channels.push({ sampler, target: { node, path: 'weights' } })
    g.animations.push(a)
  }
  g.buffers[0].byteLength = length
  const raw = Buffer.from(JSON.stringify(g)),
    json = Buffer.alloc((raw.length + 3) & ~3, 32)
  raw.copy(json)
  const u32 = (...ns) => Buffer.from(Uint32Array.from(ns).buffer)
  writeFileSync(
    dir + filename,
    Buffer.concat([
      u32(0x46546c67, 2, 28 + json.length + length, json.length, 0x4e4f534a),
      json,
      u32(length, 0x004e4942),
      ...data,
    ]),
  )
}
