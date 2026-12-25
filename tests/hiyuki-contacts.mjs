// Node 24, CPU only. Exercise the Studio mixer, not the portable model.
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {kit, sequences, score, request} from '../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'
import {poses} from '../projects/studio-demo/pipelines/hiyuki-combat/poses.mjs'
import {decodeMotion} from '../projects/studio-demo/content/characters/hiyuki-combat/motion.ts'
import {fitCollar, fitGrip} from '../projects/studio-demo/content/characters/hiyuki-katana/fit.ts'
import {fitRelease} from '../projects/studio-demo/content/characters/hiyuki-combat/release.ts'
import {rig} from '../projects/studio-demo/content/characters/hiyuki-combat/rig.ts'
import {sourceFile} from '../apps/api/registry.ts'

const file = name => sourceFile('studio-demo', 'public/assets/hiyuki/'+name+'.glb')
if (!existsSync(file('HIYUKI'))) {
  console.log('hiyuki-contacts: skipped, no public/assets/hiyuki/HIYUKI.glb on this machine (docs/production/assets.md)')
  process.exit(0)
}
const loader = new GLTFLoader()
loader.register(()=>({name:'EXT_texture_webp', loadTexture:async()=>new T.Texture()}))
const load = async name => (await loader.parseAsync(Uint8Array.from(readFileSync(file(name))).buffer,'')).scene
const model = await load('HIYUKI'), sword = await load('katana')
const bone = n => model.getObjectByName(n)
const v = () => new T.Vector3()
const point = n => bone(n).getWorldPosition(v())
const skin = bone('body_00001001')
assert.equal(bone('Head').morphTargetInfluences.length,26)
fitCollar(model)
sword.name = 'katana'
bone('katana_gripR').add(sword)
sword.rotation.x = Math.PI/2
model.updateMatrixWorld(true)
const {clips,traces} = decodeMotion(Uint8Array.from(gunzipSync(readFileSync('projects/studio-demo/content/characters/hiyuki-combat/motion.bin.gz'))).buffer)
for (const [id,c] of Object.entries(clips)) {
  fitGrip(c)
  fitRelease(id,c)
}
const player = rig(model,new T.AnimationMixer(model),clips,sword)
const vertex = i => skin.getVertexPosition(i,v())
const onSword = i => sword.worldToLocal(vertex(i).applyMatrix4(skin.matrixWorld))
function sample(step,f,prev) {
  player.pose(step,f,prev)
  model.updateMatrixWorld(true)
  assert(vertex(12144).distanceTo(vertex(12151))<.006,step.id+' collar '+f)
}
sample(kit.G,0)
const grip = sword.worldToLocal(point('handL'))
const pads = [6418,6419,6369,7512,6159,16160,16730]
const ref = pads.map(onSword)
let worst = 0, drift = 0, tip = 0
function held(label) {
  const delta = grip.distanceTo(sword.worldToLocal(point('handL')))
  worst = Math.max(worst,delta)
  assert(delta<.002,label+' left wrist '+delta)
  pads.forEach((i,j)=>assert(onSword(i).distanceTo(ref[j])<.002,label+' grip '+i))
}
for (const step of Object.values(kit)) {
  const {id,n} = step
  for (let k=0; k<=4*n; k++) {
    const f = k/4
    sample(step,f)
    if (k%4===0) {
      const edge = sword.localToWorld(v().set(-.00025947,-.1604652,-.7942165))
      tip = Math.max(tip,edge.distanceTo(v().fromArray(traces[id][f].tip)))
    }
    if (id==='IN' && f<65 || id==='OUT' && f>7 || id==='A3' && f>25 && f<58 ||
        id==='C1' && f>4 && f<32 || id==='J2' && f>7 && f<42) continue
    held(id+' '+f)
  }
}
assert(tip<.001,'tip '+tip)
const pairs = new Map()
function add(a,b) { pairs.set(a.id+'@'+a.end+'>'+b.id,[a,b]) }
for (const [,ids] of sequences) {
  const list=score(ids)
  list.slice(1).forEach((step,i)=>add(list[i],step))
}
for (const id in kit) for (const to in kit) {
  const [a,b]=score(id+' '+to)
  for (const f of [Math.max(0,a.end-6),a.end+3]) {
    const end=request(id,to,f)
    if (end!==null) add({...a,end},b)
  }
}
// Same plant windows as projects/studio-demo/pipelines/hiyuki-combat/verify.mjs.
function planted(id,side,f) {
  if (id==='IN') return f>=43
  if (id==='OUT') return f<=36
  if (id==='A3' && side==='left') return f<=13 || f>=50
  if (id==='S1') return side==='right' ? f<=2 || f>=23 : f<=8 || f>=21
  const swing=poses[id][side]
  return !swing || f<=swing[0] || f>=swing[1]
}
for (const [label,[a,b]] of pairs) {
  sample(b,0,a)
  const feet = [point('footR'),point('footL')]
  for (let f=0; f<=6; f+=.25) {
    sample(b,f,a)
    if (!(a.id==='A3' && a.end<58 || b.id==='C1' && f>4)) held(label+' '+f)
    for (const [i,side] of ['right','left'].entries()) {
      if (!planted(a.id,side,a.end) || !planted(b.id,side,0) || !planted(b.id,side,f)) continue
      drift = Math.max(drift,feet[i].distanceTo(point(i?'footL':'footR')))
      assert(drift<.002,label+' planted foot '+drift)
    }
  }
}
player.stop()
console.log({pairs:pairs.size,gripMm:worst*1000,plantMm:drift*1000,tipMm:tip*1000})
