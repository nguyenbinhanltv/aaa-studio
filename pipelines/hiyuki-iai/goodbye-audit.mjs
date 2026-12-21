import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
const file=fs.readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader=new GLTFLoader()
loader.register(parser=>({name:'geo',beforeRoot(){parser.json.materials=parser.json.materials.map(()=>({}))}}))
globalThis.self=globalThis
const {scene,animations}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
const get=name=>scene.getObjectByName(name)
const head=get('head'), rest=head.getWorldQuaternion(new T.Quaternion()).invert()
const clip=animations.find(a=>a.name==='wave_goodbye_01')
import {bindGoodbye,acting} from './goodbye.mjs'
import assert from 'node:assert/strict'

const apply=bindGoodbye(scene,clip,rest.clone().invert())
const shoes=get('body_00001001_1'),pos=shoes.geometry.attributes.position,soles=[[],[]]
for(let i=0;i<pos.count;i++)if(pos.getY(i)<.13)soles[pos.getX(i)>0?0:1].push(i)
const capes=['Spring_07_cape_r','Spring_08_cape_l'].map(get)
const tips=[]
scene.traverse(n=>{if(n.isBone&&n.name.endsWith('CharakitEnd'))tips.push(n)})
const mm=new T.Vector3()
const point=(mesh,i)=>mesh.getVertexPosition(i,mm).applyMatrix4(mesh.matrixWorld).multiplyScalar(1000)
const rounded=x=>+x.toFixed(3)
function measure(raw){
  const trace=[],history=[],worst={mm:0}
  let floor=Infinity,seatHits=0
  for(let k=0;k<=Math.round(clip.duration*60);k++){
    const f=k/2
    apply(f,true,raw)
    const {weights}=acting(f)
    assert.ok(Object.values(weights).every(w=>w>=0&&w<=1))
    const low=soles.map(ids=>{
      let y=Infinity
      for(const i of ids)y=Math.min(y,point(shoes,i).y)
      return rounded(y)
    })
    const feet=[322,2097].map(i=>point(shoes,i).toArray().map(rounded))
    const hand=get('middle_distalL').getWorldPosition(mm).multiplyScalar(1000).toArray().map(rounded)
    for(const mesh of capes)for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      const {x,y,z}=point(mesh,i)
      floor=Math.min(y,floor)
      if(y<423 && Math.hypot(x,z-40)<193)seatHits++
    }
    trace.push({f,low,feet,hand})
    const sample=tips.map(n=>n.getWorldPosition(new T.Vector3()).multiplyScalar(1000))
    if(k>=2)sample.forEach((v,j)=>{
      const d=v.clone().add(history[0][j]).addScaledVector(history[1][j],-2).length()
      if(d>worst.mm)Object.assign(worst,{mm:rounded(d),tip:tips[j].name,f:f-.5})
    })
    history.push(sample)
    if(history.length>2)history.shift()
  }
  const drift=[0,1].map(j=>rounded(Math.max(...trace.map(r=>
    Math.hypot(...r.feet[j].map((v,i)=>v-trace[0].feet[j][i]))))))
  const x=[69,75,83,91,97].map(f=>trace[2*f].hand[0])
  const report={floor:rounded(floor),seatHits,drift,worst,x}
  console.log(raw?'source':'goodbye',report)
  return {...report,trace}
}
const source=measure(true),goodbye=measure(false)
assert.ok(goodbye.trace.every(({low})=>Math.abs(low[0])<.1&&Math.abs(low[1]-331.35)<.1))
assert.ok(Math.max(...goodbye.drift)<.01)
assert.ok(goodbye.worst.mm<source.worst.mm)
assert.ok(goodbye.floor>=0 && goodbye.seatHits===0)
const [a,b,c,d,e]=goodbye.x
assert.ok(a-b>80&&c-b>100&&c-d>100&&e-d>60)
fs.writeFileSync('work/hiyuki-katana/goodbye-p2/out/trace.json',JSON.stringify({source,goodbye}))
