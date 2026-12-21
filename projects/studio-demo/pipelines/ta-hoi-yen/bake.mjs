// Local-only GLB bake and playback regression. From the repository root with
// AAA_HOI_YEN_VRM set, run node projects/studio-demo/pipelines/ta-hoi-yen/bake.mjs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { AnimationMixer, LoopOnce, Matrix4, Quaternion, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VRMLoaderPlugin } from '@pixiv/three-vrm'
import { TA_HOI_YEN } from '../../content/characters/ta-hoi-yen.ts'

const dir = resolve('work/ta-hoi-yen/motion')
const file = join(dir, 'Ta-Hoi-Yen.glb')
const source = readFileSync(process.env.AAA_HOI_YEN_VRM || TA_HOI_YEN.file)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
assert.equal(hash(source), TA_HOI_YEN.sha256)
mkdirSync(dir, { recursive: true })
const modulePath = join(dir, 'motion.mjs')
await build({
  entryPoints: ['projects/studio-demo/content/characters/ta-hoi-yen-motion.ts'],
  bundle: true, packages: 'external', platform: 'node', format: 'esm', outfile: modulePath,
})
const { createYenMotion, yenTakes, yenTravel } = await import(pathToFileURL(modulePath).href)
globalThis.self = globalThis
async function load(bytes, vrm = false) {
  const loader = new GLTFLoader()
  if (vrm) loader.register(parser => new VRMLoaderPlugin(parser))
  loader.register(() => ({ name: 'geometry_only', loadTexture: async () => new Texture() }))
  return loader.parseAsync(Uint8Array.from(bytes).buffer, '')
}
const model = await load(source, true)
const vrm = model.userData.vrm
const { pose, sword } = createYenMotion(vrm)
const size = source.readUInt32LE(12)
const json = JSON.parse(source.toString('utf8', 20, 20+size))
const human = json.extensions.VRMC_vrm.humanoid.humanBones
const bones = await Promise.all(json.skins[0].joints.map(i => model.parser.getDependency('node', i)))
const faceIndex = json.nodes.findIndex(n => json.meshes[n.mesh]?.extras?.targetNames?.length === 26)
const face = await model.parser.getDependency('node', faceIndex)
assert.equal(face.morphTargetInfluences.length, 26)
// Keep the original geometry, textures, skin and inverse binds byte-for-byte.
// A standard glTF player must not simulate a second set of springs or facial controls.
json.asset.extras = { vrmMeta: json.extensions.VRMC_vrm.meta, source: TA_HOI_YEN.sha256 }
delete json.extensions
delete json.scenes[0].extras
json.extensionsUsed = ['KHR_materials_unlit']
for (const m of json.materials) {
  m.extensions = { KHR_materials_unlit: {} }
  delete m.emissiveFactor
}

const bin = [source.subarray(28+size)]
let length = bin[0].length
function append(array, type, extent = {}, target) {
  const data = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
  const view = json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.length, target }) - 1
  const padding = (4-data.length%4)%4
  bin.push(data, Buffer.alloc(padding))
  length += data.length + padding
  const count = array.length / ({ SCALAR: 1, VEC3: 3, VEC4: 4 })[type]
  const componentType = array instanceof Uint32Array ? 5125 : array instanceof Uint16Array ? 5123 : 5126
  return json.accessors.push({ bufferView: view, componentType, type, count, ...extent })-1
}

pose('idle',0)
model.scene.updateMatrixWorld(true)
const hand = vrm.humanoid.getRawBoneNode('rightHand')
const local = new Matrix4().copy(hand.matrixWorld).invert().multiply(sword.matrixWorld)
const p = new Vector3(), q = new Quaternion(), scale = new Vector3()
local.decompose(p,q,scale)
const children = []
const mount = json.nodes.push({ name: sword.name, translation:p.toArray(), rotation:q.normalize().toArray(), children })-1
json.nodes[human.rightHand.node].children.push(mount)
for (const child of sword.children) {
  const node = { name: child.name, translation: child.position.toArray() }
  if (child.isMesh) {
    const { geometry: g, material: m } = child
    g.computeBoundingBox()
    const a = g.attributes
    const attributes = {
      POSITION: append(a.position.array, 'VEC3', {min:g.boundingBox.min.toArray(), max:g.boundingBox.max.toArray()},34962),
      NORMAL: append(a.normal.array, 'VEC3', {},34962),
      // Studio can use HDR vertex highlights, glTF COLOR_0 is bounded.
      COLOR_0: append(a.color.array.map(v=>Math.min(1,v)), 'VEC3', {},34962),
    }
    const material = json.materials.push({ name:m.name, doubleSided:true,
      pbrMetallicRoughness: { metallicFactor:m.metalness, roughnessFactor:m.roughness } })-1
    const indices = append(g.index.array, 'SCALAR', {},34963)
    node.mesh = json.meshes.push({ name:child.name, primitives:[{attributes, material, indices}] })-1
  }
  children.push(json.nodes.push(node)-1)
}

const fps = 60
const point = o => o.getWorldPosition(new Vector3())
const tip = sword.getObjectByName('Socket_Weapon_Tip')
const foot = side => vrm.humanoid.getRawBoneNode(side+'Foot')
const root = json.nodes.findIndex(n => n.name === 'root')
const references = new Map()
const notes = {}
json.animations = yenTakes.map(take => {
  const { name, dur, loop, hits } = take
  const count = Math.round(dur*fps)+1
  const rotations = bones.map(() => [])
  const times = [], hips = [], weights = [], movement = [], samples = []
  for (let i=0; i<count; i++) {
    const time = i/fps, z = yenTravel(name,time)
    pose(name,time)
    model.scene.updateMatrixWorld(true)
    times.push(time)
    const start = json.nodes[root].translation
    movement.push(start[0],start[1],start[2]+z)
    hips.push(...vrm.humanoid.getRawBoneNode('hips').position.toArray())
    weights.push(...face.morphTargetInfluences)
    for (const [j,b] of bones.entries()) {
      const track = rotations[j], rot = b.quaternion.clone().normalize()
      if (track.length && rot.dot(new Quaternion().fromArray(track,track.length-4))<0) {
        rot.set(-rot.x,-rot.y,-rot.z,-rot.w)
      }
      track.push(...rot.toArray())
    }
    const offset = new Vector3(0,0,z)
    samples.push([point(tip),point(foot('left')),point(foot('right'))].map(v=>v.add(offset)))
  }
  references.set(name,samples)
  const input = append(new Float32Array(times),'SCALAR',{min:[0],max:[dur]})
  const channels = [], samplers = []
  function channel(node,path,values,type) {
    assert(values.every(Number.isFinite))
    const output = append(new Float32Array(values),type)
    const sampler = samplers.push({input,output,interpolation:'LINEAR'})-1
    channels.push({sampler,target:{node,path}})
  }
  rotations.forEach((track,j)=>channel(json.skins[0].joints[j],'rotation',track,'VEC4'))
  channel(human.hips.node,'translation',hips,'VEC3')
  channel(root,'translation',movement,'VEC3')
  channel(faceIndex,'weights',weights,'SCALAR')
  notes[name] = { fps, frames:count-1, loop, travel:yenTravel(name,dur), hits:hits.map(t=>Math.round(t*fps)),
    minTipY: Math.min(...samples.map(s=>s[0].y)) }
  assert(notes[name].minTipY > 0)
  if (loop) for (let i=0;i<3;i++) assert(samples[0][i].clone().add(new Vector3(0,0,notes[name].travel)).distanceTo(samples.at(-1)[i])<1e-5)
  return {name,channels,samplers,extras:notes[name]}
})
for (const [i,offset] of [0,30,58].entries()) {
  for (const [f,row] of references.get('atk'+(i+1)).entries()) {
    row.forEach((pt,k)=>assert(pt.distanceTo(references.get('combo')[offset+f][k])<1e-6))
  }
}
json.buffers[0].byteLength = length
const gltf = Buffer.from(JSON.stringify(json))
const chunk = Buffer.concat([gltf,Buffer.alloc((4-gltf.length%4)%4,32)])
const header = Buffer.alloc(20), data = Buffer.alloc(8)
header.write('glTF')
header.writeUInt32LE(2,4)
header.writeUInt32LE(28+chunk.length+length,8)
header.writeUInt32LE(chunk.length,12)
header.write('JSON',16)
data.writeUInt32LE(length)
data.write('BIN',4)
const output = Buffer.concat([header,chunk,data,...bin])
const check = await load(output)
const mixer = new AnimationMixer(check.scene)
const markers = [check.scene.getObjectByName('Socket_Weapon_Tip'),
  await check.parser.getDependency('node',human.leftFoot.node), await check.parser.getDependency('node',human.rightFoot.node)]
assert.equal(check.animations.length,yenTakes.length)
for (const clip of check.animations) {
  const action = mixer.clipAction(clip).setLoop(LoopOnce,1)
  action.clampWhenFinished = true
  action.play()
  let maxMm = 0
  for (const [f,row] of references.get(clip.name).entries()) {
    action.time = Math.min(f/fps,clip.duration)
    mixer.update(0)
    check.scene.updateMatrixWorld(true)
    markers.forEach((obj,k)=>{maxMm = Math.max(maxMm,point(obj).distanceTo(row[k])*1000)})
  }
  notes[clip.name].maxReloadMm = maxMm
  assert(maxMm<.05,clip.name+' displaced by '+maxMm+' mm')
  action.stop()
}
writeFileSync(file,output)
writeFileSync(join(dir,'clips.json'),JSON.stringify({sha256:hash(output),notes},null,2))
console.table(notes)
