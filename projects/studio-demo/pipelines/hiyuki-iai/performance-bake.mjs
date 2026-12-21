// node projects/studio-demo/pipelines/hiyuki-iai/performance-bake.mjs
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {gzipSync,gunzipSync} from 'node:zlib'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as idle from './idle.mjs'
import * as walk from './walk.mjs'
import * as cheer from './cheer.mjs'
import * as goodbye from './goodbye.mjs'
import {beats,bindPerformance,face,speak} from './performance.mjs'

const file=fs.readFileSync('public/assets/hiyuki/HIYUKI.glb')
assert.equal(createHash('sha256').update(file).digest('hex').toUpperCase(),
  '06C131C7D3E6DF33FB41BA932B5CB6854BC01FA1C3EB71F117844CC23960C68D')
const loader=new GLTFLoader()
loader.register(parser=>({name:'geometry',beforeRoot(){parser.json.materials=parser.json.materials.map(()=>({}))}}))
globalThis.self=globalThis
const {scene,animations}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
const joint=name=>scene.getObjectByName(name)
const source=name=>animations.find(c=>c.name===name)
const axes=joint('head').getWorldQuaternion(new T.Quaternion())
const inverse=axes.clone().invert()
const stand=source('idle')
const work='work/hiyuki-katana/performance/'
const cues=JSON.parse(fs.readFileSync(work+'cues.json'))
const round=(x,d=1e6)=>Math.round(x*d)/d
const clips=[]
const motion=bindPerformance(scene,animations)
const endpoints={}
function bake(name,label,frames,loop,sample){
  const tracks=stand.tracks.map(t=>{
    const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(t.name)
    const field=joint(nodeName)[propertyName]
    return {name:t.name,field,type:field.isQuaternion?'quaternion':'vector',values:[],times:[]}
  })
  const cue=cues[name],weights={}
  const results=[]
  for(let k=0;k<=frames;k++){
    const t=k/60
    const pose=sample(t)
    if(name!=='wave_goodbye_01')speak(pose,cue,t)
    const [yaw,lift]=pose.look
    const delta=new T.Quaternion().setFromEuler(new T.Euler(-lift*Math.PI/180,yaw*Math.PI/180,0,'YXZ'))
      .premultiply(inverse).multiply(axes)
    for(const n of ['eyeL','eyeR'])joint(n).quaternion.premultiply(delta).normalize()
    for(const {field,values,times} of tracks){
      const v=field.toArray().map(x=>round(x))
      if(times.length && v.every((a,j)=>a===values[values.length-v.length+j]))continue
      if(times.length && times.at(-1)<k-1){
        times.push(k-1)
        values.push(...values.slice(-v.length))
      }
      times.push(k)
      values.push(...v)
    }
    for(const [key,w] of Object.entries(pose.weights)){
      assert.ok(w>=-1e-5&&w<=1.00001,name+' '+key+' '+w)
      const a=weights[key]??=Array(frames+1).fill(0)
      a[k]=round(w,1e4)
    }
    if(beats[name]){
      const points=['hips','footL','footR','head','handL','handR','katana_hipL','katana_gripR',
        'cape_front_L_6','cape_front_R_6','hair_ponytail_C_6']
      const pts=points.map(n=>joint(n).getWorldPosition(new T.Vector3()).toArray().map(x=>round(x)))
      results.push(pts)
    }
  }
  for(const track of tracks){
    delete track.field
    track.times=track.times.map(i=>round(i/60,1e7))
  }
  const group=['ready','guard_idle','evade_side','hit_light','victory'].includes(name)?'Thế kiếm':'Biểu cảm'
  const clip={name,tracks,duration:frames/60}
  clips.push({clip,label,group,loop,weights,cue})
  if(results.length)endpoints[name]=results
  console.log(name,tracks.reduce((n,t)=>n+t.times.length,0),'keys')
}

for(const [name,[n,label]] of Object.entries(beats))bake(name,label,n,name==='guard_idle',t=>{
  motion(name,t)
  return face(name,t)
})
const rest=idle.bindIdle(scene,stand)
bake('idle','Đứng chờ',736,true,t=>{rest(t*30);return idle.acting(t*30)})
const stride=walk.bindWalk(scene,source('walk'),stand)
bake('walk','Đi bộ',672,true,t=>{stride(t*30);return walk.acting(t*30)})
const celebrate=cheer.bindCheer(scene,source('cheer'),stand,axes)
bake('cheer','Cổ vũ',696,false,t=>{
  const f=t*30-24
  celebrate(f,true,false)
  return cheer.acting(f)
})
const wave=goodbye.bindGoodbye(scene,source('wave_goodbye_01'),axes)
bake('wave_goodbye_01','Ngồi vẫy tay',316,false,t=>{wave(t*30);return goodbye.acting(t*30)})
fs.writeFileSync(work+'out/motion.json',JSON.stringify(endpoints))
// Keep the allure lines baked by allure-bake.mjs.
const path='projects/studio-demo/content/characters/hiyuki-performance/acting.json.gz'
const allure=JSON.parse(gunzipSync(fs.readFileSync(path))).filter(c=>c.clip.name.startsWith('allure_'))
fs.writeFileSync(path,gzipSync(JSON.stringify([...clips,...allure]),{level:8}))
