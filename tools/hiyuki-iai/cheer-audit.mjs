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
const clip=animations.find(a=>a.name==='cheer')
import {bindCheer,acting} from './cheer.mjs'
import assert from 'node:assert/strict'
const apply=bindCheer(scene,clip,animations.find(a=>a.name==='idle'),rest.clone().invert())
const m=get('body_00001001_1'),pos=m.geometry.attributes.position,soles=[[],[]],v=new T.Vector3()
for(let i=0;i<pos.count;i++)if(pos.getY(i)<.13)soles[pos.getX(i)>0?0:1].push(i)
const point=i=>m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).multiplyScalar(1000)
const tips=[]
scene.traverse(n=>{if(n.isBone&&/CharakitEnd/.test(n.name))tips.push(n)})
const report={}
for(const raw of [true,false]){
  const trace=[],keys=[],worst={mm:0}
  for(let k=raw?0:-48;k<=(raw?580:648);k++){
    const f=k/2
    apply(f,true,raw)
    const pose=acting(f)
    assert.ok(Object.values(pose.weights).every(w=>w>=0&&w<=1))
    const low=soles.map(ids=>{
      let min=Infinity
      for(const i of ids)min=Math.min(min,point(i).y)
      return +min.toFixed(3)
    })
    const feet=[322,2097].map(i=>point(i).toArray().map(x=>+x.toFixed(3)))
    const hands=['handL','handR'].map(s=>Math.round(get(s).getWorldPosition(v).y*1000))
    trace.push({f,low,feet,hands})
    keys.push(tips.map(n=>n.getWorldPosition(new T.Vector3()).multiplyScalar(1000)))
  }
  for(let i=1;i<keys.length-1;i++)keys[i].forEach((p,j)=>{
    const mm=keys[i-1][j].clone().add(keys[i+1][j]).addScaledVector(p,-2).length()
    if(mm>worst.mm)Object.assign(worst,{mm:+mm.toFixed(3),tip:tips[j].name,f:trace[i].f})
  })
  const drift=[0,1].map(j=>Math.max(...trace.map(r=>Math.hypot(r.feet[j][0]-trace[0].feet[j][0],r.feet[j][2]-trace[0].feet[j][2]))))
  const result={drift,low:Math.min(...trace.flatMap(r=>r.low)),high:Math.max(...trace.flatMap(r=>r.low)),worst,
    seam:Math.max(...keys[0].map((p,i)=>p.distanceTo(keys.at(-1)[i])))}
  console.log(raw?'source':'cheer',result)
  report[raw?'source':'cheer']={...result,trace}
}
assert.ok(report.cheer.seam<.01)
assert.ok(report.cheer.worst.mm<report.source.worst.mm)
assert.ok(Math.max(...report.cheer.drift)<.01)
assert.ok(report.cheer.low>-.1 && report.cheer.high<.1)
fs.writeFileSync('work/hiyuki-katana/cheer-p2/out/trace.json',JSON.stringify(report))
