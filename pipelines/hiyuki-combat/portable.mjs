// Node 24. Bake Studio's corrections into a distinct portable review model.
// The original motion source must stay raw for studio.mjs.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { build } from 'esbuild'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { fitCollar, fitGrip } from '../../projects/studio-demo/content/characters/hiyuki-katana/fit.ts'
import { fitRelease } from '../../projects/studio-demo/content/characters/hiyuki-combat/release.ts'
import { rig } from '../../projects/studio-demo/content/characters/hiyuki-combat/rig.ts'
import { kit } from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'

const src = 'pipelines/hiyuki-combat/', raw = 'work/hiyuki-combat/', out = 'work/hiyuki-tuyet-mai/'
mkdirSync(out, { recursive: true })
const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
const parse = bytes => loader.parseAsync(Uint8Array.from(bytes).buffer, '')
const source = readFileSync(raw + 'Hiyuki.glb')
const { scene, animations } = await parse(source)
const end = 20 + source.readUInt32LE(12)
const g = JSON.parse(source.subarray(20, end))
const data = [source.subarray(end+8)]
function overwrite(id, attr) {
  const a = g.accessors[id], view = g.bufferViews[a.bufferView]
  const buf = Buffer.from(attr.buffer, attr.byteOffset, attr.byteLength)
  assert.equal(buf.length, view.byteLength)
  assert(!view.byteStride && !a.byteOffset)
  buf.copy(data[0], view.byteOffset || 0)
}
function append(values, n) {
  const buf = Buffer.from(Float32Array.from(values).buffer)
  const v = g.bufferViews.push({ buffer:0, byteOffset:g.buffers[0].byteLength, byteLength:buf.length })-1
  data.push(buf)
  g.buffers[0].byteLength += buf.length
  const spec = n===1 ? { type:'SCALAR', min:[0], max:[buf.readFloatLE(buf.length-4)] } : { type:'VEC'+n }
  return g.accessors.push({ bufferView:v, componentType:5126, count:values.length/n, ...spec })-1
}
fitCollar(scene)
const body = scene.getObjectByName('body_00001001').geometry.attributes
const attr = g.meshes.flatMap(m=>m.primitives).map(p=>p.attributes).find(a=>g.accessors[a.POSITION].count===19416)
overwrite(attr.JOINTS_0, body.skinIndex.array)
overwrite(attr.WEIGHTS_0, body.skinWeight.array)
const clips = Object.fromEntries(animations.map(c=>[c.name.slice(4),c]))
const blade = scene.getObjectByName('katana')
const player = rig(scene, new T.AnimationMixer(scene), clips, blade)
for (const [id,clip] of Object.entries(clips)) {
  fitGrip(clip)
  fitRelease(id,clip)
  const anim = g.animations.find(a=>a.name===clip.name)
  const track = ch => T.PropertyBinding.sanitizeNodeName(g.nodes[ch.target.node].name)+'.'+
    ({ rotation:'quaternion', translation:'position' })[ch.target.path]
  const channels = new Map(anim.channels.map(ch=>[track(ch),anim.samplers[ch.sampler]]))
  for (const t of clip.tracks) {
    if (t.name.endsWith('.quaternion') || t.name.endsWith('.position')) overwrite(channels.get(t.name).output, t.values)
  }
  // Sample the constrained off hand between the original 60 Hz keys.
  const joints = clip.tracks.filter(t=>/^(upper_arm|lower_arm|hand)L\.quaternion$/.test(t.name)
    || (id==='C1' && /^(thumb|index|middle|ring|little)_.*L\.quaternion$/.test(t.name)))
  const frames = [], values = joints.map(()=>[])
  const bones = joints.map(t=>scene.getObjectByName(t.name.split('.')[0]))
  for(let f=0; f<=kit[id].n; f += id==='C1' && f>=4 && f<5 ? 1/32 : .25){
    player.pose({id},f)
    frames.push(f/60)
    bones.forEach((bone,j)=>values[j].push(...bone.quaternion.toArray()))
  }
  player.stop()
  const keys = append(frames,1)
  joints.forEach((track,j)=>Object.assign(channels.get(track.name), {input:keys,output:append(values[j],4)}))
  if (id!=='IN' && id!=='OUT') continue
  // Where the sword is seated its transform cancels a moving parent.
  // Subdivide that interval to avoid linear interpolation through the saya.
  const times=[], positions=[], rotations=[]
  for (let frame=0; frame<=kit[id].n;) {
    player.pose({id},frame)
    times.push(frame/60)
    positions.push(...blade.position.toArray())
    rotations.push(...blade.quaternion.toArray())
    frame += (id==='IN' ? frame<16 : frame>=68) ? 1/16 : 1
  }
  player.stop()
  const input = append(times,1)
  Object.assign(channels.get('katana.position'), { input, output:append(positions,3) })
  Object.assign(channels.get('katana.quaternion'), { input, output:append(rotations,4) })
}
const json = Buffer.from(JSON.stringify(g))
const padded = Buffer.alloc((json.length+3)&~3,32)
json.copy(padded)
const u32 = (...ns)=>Buffer.from(Uint32Array.from(ns).buffer)
const len = g.buffers[0].byteLength
const bytes = Buffer.concat([u32(0x46546c67,2,28+padded.length+len,padded.length,0x4e4f534a),padded,u32(len,0x004e4942),...data])
assert.equal(bytes.length,bytes.readUInt32LE(8))
const loaded = await parse(bytes)
const node = n=>loaded.scene.getObjectByName(n)
assert.equal(loaded.animations.length,Object.keys(kit).length)
assert.equal(node('Head').morphTargetInfluences.length,26)
// GLTFLoader normalizes floating point skin weights on import.
assert(node('body_00001001').geometry.attributes.skinWeight.array.every((w,i)=>Math.abs(w-body.skinWeight.array[i])<1e-6))
const mixer = new T.AnimationMixer(loaded.scene)
const trace = JSON.parse(readFileSync(raw+'trace.json'))
let seat=0, tip=0, collar=0
for(const clip of loaded.animations){
  const id=clip.name.slice(4),action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
  action.clampWhenFinished=true
  for(let f=0; f<=kit[id].n;){
    action.time=f/60
    action.paused=false
    mixer.update(0)
    loaded.scene.updateMatrixWorld(true)
    const edge=node('katana').localToWorld(new T.Vector3(-.00025947,-.1604652,-.7942165))
    const seated=id==='IN' && f<=16 || id==='OUT' && f>=68
    if(seated)seat=Math.max(seat,edge.distanceTo(node('katana_hipL').localToWorld(new T.Vector3(-.00025947,.7942165,-.1604652))))
    if(Number.isInteger(f))tip=Math.max(tip,edge.distanceTo(new T.Vector3(...trace[id][f].tip)))
    const vertex=i=>node('body_00001001').getVertexPosition(i,new T.Vector3())
    collar=Math.max(collar,vertex(12144).distanceTo(vertex(12151)))
    f+=seated?1/32:.25
  }
  action.stop()
}
console.log({seat,tip,collar})
assert(seat<.001 && tip<.001 && collar<.006)
const js=(await build({entryPoints:[src+'viewer.mjs'],bundle:true,minify:true,write:false})).outputFiles[0].text
const html=readFileSync(src+'index.html','utf8')
writeFileSync(out+'Hiyuki.glb',bytes)
writeFileSync(out+'Hiyuki.html',html+'<!-- Three.js\n'+readFileSync('node_modules/three/LICENSE','utf8')+' --><script>window.traces='+JSON.stringify(trace)+';window.bakedGrip=true;window.modelUrl="data:model/gltf-binary;base64,'+bytes.toString('base64')+'"</script><script>'+js.replaceAll('</script','<\\/script')+'</script></body></html>')
