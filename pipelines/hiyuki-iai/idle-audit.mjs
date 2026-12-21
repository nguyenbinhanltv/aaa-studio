// Re-sample the production GLB at 60 Hz. Only the review layer is applied.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {acting,bindIdle,length} from './idle.mjs'
const file=readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader=new GLTFLoader()
loader.register(parser=>({name:'geometryOnly',beforeRoot(){
  parser.json.materials=parser.json.materials.map(()=>({}))
}}))
const {scene,animations}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
const clip=animations.find(a=>a.name==='idle')
const sample=bindIdle(scene,clip)
const body=scene.getObjectByName('body_00001001_1')
const pos=body.geometry.attributes.position
const soles=[[],[]]
for(let i=0;i<pos.count;i++) if(pos.getY(i)<.13) soles[pos.getX(i)>0?0:1].push(i)
const p=new T.Vector3()
const vec=(i)=>body.getVertexPosition(i,p).applyMatrix4(body.matrixWorld).multiplyScalar(1000)
const tips=[]
scene.traverse(node=>{if(/_(CharakitEnd|[36])$/.test(node.name)&&node.isBone)tips.push(node)})
const round=n=>+n.toFixed(4)
const report={}
for(const pass of ['original','idle']){
  const feet=[],points=[]
  for(let k=0;k<=length*2;k++){
    const f=k/2
    sample(f,true,pass==='original')
    const {weights}=acting(f)
    assert.ok(Object.values(weights).every(v=>v>=0&&v<=1))
    points.push(tips.map(node=>node.getWorldPosition(new T.Vector3()).multiplyScalar(1000)))
    const heights=soles.map(indices=>{
      let min=Infinity
      for(const i of indices) min=Math.min(min,vec(i).y)
      return round(min)
    })
    const support=f<175||f>=318?506:2095
    feet.push({f,heights,stance:vec(support).toArray().map(round)})
  }
  const worst={mm:0}
  for(let k=0;k<length*2;k++) for(const [i,point] of points[k].entries()){
    const mm=points[(k+length*2-1)%(length*2)][i].clone().add(points[k+1][i]).addScaledVector(point,-2).length()
    if(mm>worst.mm)Object.assign(worst,{mm,f:k/2,tip:tips[i].name})
  }
  const closure=Math.max(...points[0].map((v,i)=>v.distanceTo(points.at(-1)[i])))
  const rest=[[0,96,1],[214,260,0]].map(([a,b,side])=>round(Math.max(...feet.slice(2*a,2*b+1).map(r=>Math.abs(r.heights[side])))))
  const travel=[[0,172],[176,314],[320,368]].map(([a,b])=>{
    const [x,,z]=feet[2*a].stance
    return round(Math.max(...feet.slice(2*a,2*b+1).map(r=>Math.hypot(r.stance[0]-x,r.stance[2]-z))))
  })
  const floor=round(Math.min(...feet.flatMap(r=>r.heights)))
  const hover=round(Math.max(...feet.map(r=>Math.min(...r.heights))))
  report[pass]={rest,travel,floor,hover,worst,closure,feet}
  console.log(pass,{rest,travel,floor,hover,worst,closure})
}
assert.ok(report.idle.closure<.01)
assert.deepEqual(acting(0),acting(length))
writeFileSync('work/hiyuki-katana/idle-p2/out/contact.json',JSON.stringify(report))
