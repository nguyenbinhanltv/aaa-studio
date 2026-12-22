import { readFileSync } from 'node:fs'
// Loaded by the backend's one registration point for connectors (apps/api/packages.ts connector()); the helpers it is
// handed are typed by the backend's documented surface for connectors, tools/connector-host.ts.
import type { Validation } from '../../tools/connector-host.ts'
type Row = Record<string, any>
export const profile = 'co-thanh'
export const contract = JSON.parse(readFileSync(new URL('./motion.json', import.meta.url), 'utf8'))

export function validate(files: Map<string, Buffer>, contract: Row, api: Validation) {
  const ensure: Validation['ensure'] = api.ensure
  const { fingerprint, z } = api
  const required = ['body.glb', 'clips.json', 'effects.json', 'cues.json']
  ensure(files.size === 4 && required.every((k) => files.has(k)), 'INVALID_FILE_SET')
  const clips = JSON.parse(files.get('clips.json')!.toString())
  ensure(clips?.role === 'enemy' && fingerprint(clips) === fingerprint(contract.enemy), 'MOTION_MISMATCH')
  const body = files.get('body.glb')!
  ensure(
    body.length > 20 &&
      body.toString('ascii', 0, 4) === 'glTF' &&
      body.readUInt32LE(4) === 2 &&
      body.readUInt32LE(8) === body.length &&
      body.readUInt32LE(16) === 0x4e4f534a,
    'BAD_GLB',
  )
  const g = JSON.parse(body.toString('utf8', 20, 20 + body.readUInt32LE(12)))
  ensure(
    g.buffers?.length === 1 &&
      !('uri' in g.buffers[0]) &&
      !g.images?.length &&
      (g.extensionsUsed ?? []).every((e: string) => e === 'KHR_materials_unlit') &&
      g.meshes?.length,
    'UNSUPPORTED_GLTF',
  )
  const nodes: Row[] = g.nodes
  ensure(Array.isArray(nodes) && nodes.length <= 4096, 'BAD_HIERARCHY')
  const mounted = new Set<number>()
  for (const socket of clips.sockets)
    ensure(nodes.filter((n) => n.name === socket).length === 1, 'INVALID_SOCKET')
  const fixed = new Set<number>()
  function walk(index: number, chain: number[]) {
    ensure(nodes[index] && !mounted.has(index) && chain.length < 128, 'BAD_HIERARCHY')
    mounted.add(index)
    if (nodes[index].name === 'Socket_Ground_Center') for (const i of [...chain, index]) fixed.add(i)
    for (const child of nodes[index].children ?? []) walk(child, [...chain, index])
  }
  for (const i of g.scenes[g.scene].nodes) walk(i, [])
  ensure(mounted.size === nodes.length, 'UNREACHABLE_NODE')
  const names = nodes.map((n) => n.name).filter(Boolean)
  ensure(new Set(names).size === names.length, 'DUPLICATE_NODE')
  ensure(fixed.size && g.animations?.length === clips.clips.length, 'BAD_RIG')
  for (const clip of clips.clips) {
    const anim = g.animations.find((a: Row) => a.name === clip.name)
    ensure(
      anim?.channels.length &&
        anim.channels.every(
          ({ target: t }: Row) =>
            nodes[t.node] && !fixed.has(t.node) && ['translation', 'rotation', 'scale'].includes(t.path),
        ),
      'BAD_TRACK',
    )
    ensure(
      Math.round(Math.max(...anim.samplers.map((s: Row) => g.accessors[s.input].max[0])) * 60) ===
        Math.round(clip.dur * 60),
      'BAD_DURATION',
    )
  }
  z.object({ effect: z.literal('guardian.sweep.v1'), color: z.number().int().min(0).max(0xffffff) })
    .strict()
    .parse(JSON.parse(files.get('effects.json')!.toString()))
  z.object({ event: z.literal('sweep'), hz: z.number().min(40).max(800) })
    .strict()
    .parse(JSON.parse(files.get('cues.json')!.toString()))
  return fingerprint([clips.rigId, clips.up, clips.forward, clips.units, nodes, g.skins ?? []])
}
