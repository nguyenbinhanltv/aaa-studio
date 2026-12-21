// Export only the animated channels. Studio already owns the model and the props.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { MathUtils, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { kit } from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'
import { poses } from './poses.mjs'
import { sample } from '../../projects/studio-demo/content/effects/hiyuki-twin/curve.mjs'

// Match the solve() travel term before it adds pelvis lean. The same pose must
// have identical offsets both standalone and when cut short by a branch.
function travel(id, f) {
  const { right, left } = poses[id]
  if (!right) return 0
  if (id === 'S1') return sample([[0,0],[5,.06],[10,.195],[15,.407],[20,.564],[25,.68],[52,.68]], f)[0] / kit[id].z
  if (id === 'J1') return MathUtils.clamp((f-12)/32, 0, 1)
  if (id === 'J2') return MathUtils.clamp((f-8)/27, 0, 1)
  return (MathUtils.smoothstep(f,right[0],right[1]) + MathUtils.smoothstep(f,left[0],left[1])) / 2
}
const dir = 'work/hiyuki-combat/'
const out = 'projects/studio-demo/content/characters/hiyuki-combat/'
const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new Texture() }))
const { animations } = await loader.parseAsync(Uint8Array.from(readFileSync(dir+'Hiyuki.glb')).buffer, '')
const trace = JSON.parse(readFileSync(dir+'trace.json'))
const clips = {}
const values = []
for (const clip of animations) {
  const id = clip.name.slice(4)
  const frames = kit[id].n + 1
  if (trace[id].length !== frames) throw Error(id)
  clips[id] = clip.tracks.map(track => {
    if (track.times.length !== frames) throw Error(track.name)
    const n = track.getValueSize()
    const a = track.values
    const fixed = a.every((v,i) => v === a[i%n])
    const samples = fixed ? a.subarray(0,n) : a
    values.push(Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength))
    return [track.name,samples.length]
  })
  const edge = Float32Array.from(trace[id].flatMap(row => [...row.base,...row.mid,...row.tip]))
  values.push(Buffer.from(edge.buffer))
  values.push(Buffer.from(Float32Array.from({length:frames}, (_,f)=>travel(id,f)).buffer))
}
if (Object.keys(clips).length !== Object.keys(kit).length) throw Error('incomplete motion')
const json = Buffer.from(JSON.stringify(clips))
const header = Buffer.alloc(4 + Math.ceil(json.length / 4) * 4, 32)
header.writeUInt32LE(header.length)
json.copy(header,4)
const data = gzipSync(Buffer.concat([header,...values]), {level:9})
mkdirSync(out,{ recursive:true })
writeFileSync(out+'motion.bin.gz', data)
console.log(data.length, 'bytes', Object.keys(clips).length, 'clips',clips.G.slice(-6))
