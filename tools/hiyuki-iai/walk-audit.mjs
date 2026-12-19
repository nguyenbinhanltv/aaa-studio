import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {acting,bindWalk,contacts,distance,period} from './walk.mjs'
const file=readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader=new GLTFLoader()
loader.register(parser=>({name:'geometryOnly',beforeRoot(){parser.json.materials=parser.json.materials.map(()=>({}))}}))
const {scene,animations}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
const apply=bindWalk(scene,...['walk','idle'].map(name=>animations.find(a=>a.name===name)))
const mesh=scene.getObjectByName('body_00001001_1'),pos=mesh.geometry.attributes.position
const v=new T.Vector3(),point=i=>mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).multiplyScalar(1000)
const toes=[[],[]],tips=[]
for(let i=0;i<pos.count;i++)if(pos.getY(i)<.13)toes[pos.getX(i)>0?0:1].push(i)
scene.traverse(n=>{if(n.isBone && /_(CharakitEnd|[36])$/.test(n.name))tips.push(n)})
const round=x=>+x.toFixed(3)
const report={}
for(const pass of ['original','walk','blend']){
  const samples=[],points=[],transition=pass==='blend'
  const duration=pass==='walk'?period*6:period
  for(let k=transition?-28:0;k<=(transition?252:duration*2);k++){
    const f=k/2,travel=apply(f,pass)
    const heights=toes.map(set=>{
      let min=Infinity
      for(const i of set)min=Math.min(min,point(i).y)
      return round(min)
    })
    const pins=[322,2097].map(i=>{const p=point(i);return [round(p.x),round(p.z+travel*1000)]})
    samples.push({f,travel:round(travel*1000),heights,pins})
    points.push(tips.map(n=>n.getWorldPosition(new T.Vector3()).multiplyScalar(1000)))
  }
  const worst={mm:0}
  for(let k=transition?1:0;k<points.length-1;k++){
    const prev=points[k===0?points.length-2:k-1],next=points[k+1]
    for(const [i,p] of points[k].entries()){
      const mm=prev[i].clone().add(next[i]).addScaledVector(p,-2).length()
      if(mm>worst.mm)Object.assign(worst,{mm:round(mm),f:samples[k].f,name:tips[i].name})
    }
  }
  const seam=round(Math.max(...points[0].map((p,i)=>p.distanceTo(points.at(-1)[i]))))
  const low=Math.min(...samples.flatMap(r=>r.heights))
  const gap=Math.max(...samples.map(r=>Math.min(...r.heights)))
  const slide=transition?[]:contacts.map(([i,,,,start,end])=>{
    const pin=f=>{
      const [x,z]=samples[(f<0?f+period:f)*2].pins[i===322?0:1]
      return [x,z-(f<0?distance*1000:0)]
    }
    const [x,z]=pin(start)
    let max=0
    for(let f=start;f<=end;f+=.5){
      const [a,b]=pin(f)
      max=Math.max(max,Math.hypot(x-a,z-b))
    }
    return round(max)
  })
  const result={seam,low,gap,slide,worst}
  console.log(pass,result)
  report[pass]={...result,samples}
}
for(let t=0;t<=period*6;t+=.5)assert.ok(Object.values(acting(t).weights).every(w=>w>=0&&w<=1))
assert.deepEqual(acting(0),acting(period*6))
assert.ok(report.walk.seam<.01 && report.blend.seam<.01)
assert.ok(Math.max(...report.walk.slide)<.01)
assert.ok(report.walk.worst.mm<report.original.worst.mm)
for(const pass of ['walk','blend']) {
  assert.ok(report[pass].low>-.1 && report[pass].gap<.1)
}
writeFileSync('work/hiyuki-katana/walk-p2/out/contact.json',JSON.stringify(report))
