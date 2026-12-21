// node pipelines/hiyuki-iai/secondary-study.mjs work/<new-dir> [review.json]
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {fitCollar} from '../../projects/studio-demo/content/characters/hiyuki-katana/fit.ts'
import {motion} from '../../projects/studio-demo/content/characters/hiyuki-r1/motion.ts'
import {traceSecondary,eventOffset,quietWindow} from '../../.agents/skills/aaa-combat-animation/scripts/secondary-trace.mjs'

const out=resolve(process.argv[2])
assert.equal(resolve(out,'..'),resolve('work'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const base='projects/studio-demo/content/characters/'
const glb=readFileSync('public/assets/hiyuki/HIYUKI.glb')
const r1=readFileSync(base+'hiyuki-r1/motion.bin.gz')
const acting=readFileSync(base+'hiyuki-performance/acting.json.gz')
const gait=readFileSync(base+'hiyuki-performance/gait.json.gz')
const report={model:sha(glb),motion:sha(r1),acting:sha(acting),gait:sha(gait),clips:{}}
const review=process.argv[3]?JSON.parse(readFileSync(process.argv[3])):null
if(review){
  assert.equal(review.model,report.model)
  assert.equal(review.motion,report.motion)
}
const parse=bytes=>JSON.parse(gunzipSync(bytes))
const walk=parse(acting).find(t=>t.clip.name==='walk')
const takes=parse(gait).map(({clip,travel})=>{
  if(clip.name==='walk'){
    const hips=clip.tracks[0]
    assert.equal(hips.name,'hips.position')
    clip.tracks=walk.clip.tracks.map(t=>t.name===hips.name?hips:t)
  }
  const action=T.AnimationClip.parse(clip)
  assert.equal(travel.length,Math.round(action.duration*60)+1)
  return {clip:action,travel}
})
// Use the actual R1 decoder in this offline Node process only.
const previous=globalThis.fetch
try{
  globalThis.fetch=async url=>{
    assert.ok(url.protocol==='file:'&&url.pathname.endsWith('/hiyuki-r1/motion.bin.gz'))
    return new Response(r1)
  }
  takes.push(...await motion())
}finally{globalThis.fetch=previous}

const loader=new GLTFLoader()
loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new T.Texture()}))
const {scene}=await loader.parseAsync(Uint8Array.from(glb).buffer,'')
fitCollar(scene)
const chains=[]
scene.traverse(o=>{
  if(!/^(hair_|cape_|ribbon_).*_1$/.test(o.name))return
  const nodes=[o]
  while(!nodes.at(-1).name.endsWith('_CharakitEnd')){
    assert.equal(nodes.at(-1).children.length,1,o.name)
    nodes.push(nodes.at(-1).children[0])
  }
  chains.push({id:o.name.slice(0,-2),parent:o.parent,nodes})
})
assert.equal(chains.length,13)
// Follow one fixed, strongly weighted distal vertex. Never reselect by its
// current extremum, which would mix movement with changing vertex identities.
const chest=scene.getObjectByName('upperChest')
scene.updateMatrixWorld(true)
for(const c of chains){
  const bone=c.nodes.at(-2),end=c.nodes.at(-1).getWorldPosition(new T.Vector3())
  let min=Infinity
  scene.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    const joint=mesh.skeleton.bones.indexOf(bone)
    if(joint<0)return
    const {skinIndex,skinWeight}=mesh.geometry.attributes
    for(let i=0;i<skinIndex.count;i++)for(let k=0;k<4;k++){
      const weight=skinWeight.getComponent(i,k)
      if(skinIndex.getComponent(i,k)!==joint||weight<.5)continue
      const d=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld).distanceTo(end)
      if(d<min){min=d;c.witness={mesh,i,weight}}
    }
  })
  assert.ok(c.witness,c.id)
}
mkdirSync(out)
const mixer=new T.AnimationMixer(scene)
const p=o=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
const marks={walk_jog:[[112,18,18],[280,18,18]],'hoa-luan':[[68,8,14]],
  'anh-liet':[[195,4,4],[204,4,4],[212,4,4],[221,4,4],[231,4,4],[240,4,4]],
  'loi-giang':[[231,10,12]]}
for(const {clip,id=clip.name,travel} of takes){
  const name=clip.name,count=Math.round(clip.duration*60)
  const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
  action.paused=true
  const keyed=new Set(clip.tracks.filter(t=>t.times.length>1).map(t=>t.name))
  const info=report.clips[id]={name,count,loop:!!travel,anchors:{},tracks:0,channels:{},maxReplayMm:0}
  for(const c of chains){
    info.anchors[c.id]=c.parent.name
    for(const n of c.nodes.slice(0,-1)){
      assert.ok(keyed.has(n.name+'.quaternion'),id+' '+n.name)
      info.tracks++
    }
  }
  function sample(frame){
    action.time=Math.min(clip.duration,frame/60)
    mixer.update(0)
    scene.updateMatrixWorld(true)
    const k=Math.floor(frame)
    const z=travel?T.MathUtils.lerp(travel[k],travel[k+1]??travel[k],frame-k):0
    const pos=o=>{const a=p(o);a.z+=z;return a.toArray()}
    const torso=chest.getWorldQuaternion(new T.Quaternion()).toArray()
    return chains.map(({parent,nodes,witness:{mesh,i}})=>{
      const skin=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld)
      skin.z+=z
      return {parent:parent.getWorldQuaternion(new T.Quaternion()).toArray(),joints:nodes.map(pos),skin:skin.toArray(),torso,z}
    })
  }
  const rows=Array.from({length:count+1},(_,f)=>sample(f))
  const edges=travel?[60,120,240,480].map(hz=>{
    const h=60/hz
    return {hz,samples:[0,h,count-h,count].map(sample)}
  }):[]
  // Different traversal order and actual subframe seeks on a shared timeline.
  for(const hz of [30,60,120]){
    for(let k=0;k<=count*hz/60;k++){
      const frame=k*60/hz
      const pose=sample(frame)
      if(!Number.isInteger(frame))continue
      pose.forEach((r,i)=>{
        const ref=rows[frame][i].joints.at(-1)
        const gap=new T.Vector3(...r.joints.at(-1)).distanceTo(new T.Vector3(...ref))*1000
        info.maxReplayMm=Math.max(info.maxReplayMm,gap)
      })
    }
  }
  for(const f of [count,0,Math.floor(count*.7),3])assert.deepEqual(sample(f),rows[f])
  assert.ok(info.maxReplayMm<1e-5)
  const frames=review?.views[id==='hoa-luan'?'hoa-film':id==='anh-liet'?'anh-film':'']?.frames
  if(frames)for(const f of frames){
    sample(f.frame)
    for(const key of ['hips','head','upper_armL','upper_armR']){
      const ref=new T.Vector3(...f.points[key].stage)
      assert.ok(p(scene.getObjectByName(key)).distanceTo(ref)<.0001,'Check registration '+key+' '+f.frame)
    }
  }
  const traces={}
  for(const [i,c] of chains.entries()){
    const sequence=rows.map(r=>r[i])
    const trace=traceSecondary({rows:sequence,hz:60,loop:!!travel})
    const {steps,...stats}=trace
    assert.ok(stats.maxStretchMm<.01)
    const events=(marks[id]??[]).map(args=>eventOffset(trace,...args))
    const torso=traceSecondary({rows:sequence.map(r=>({...r,parent:r.torso})),hz:60})
    const skin=traceSecondary({rows:sequence.map(r=>({...r,joints:[r.joints[0],r.skin]})),hz:60})
    const witness={mesh:c.witness.mesh.name,index:c.witness.i,weight:c.witness.weight}
    const edgeRates=edges.map(({hz,samples})=>{
      // Only the first and last differences are compared here. Do not join
      // the middle pair, which straddles the whole clip.
      const delta=(key,orient)=>{
        const points=samples.map(frame=>{
          const r=frame[i],tip=key==='skin'?r.skin:r.joints.at(-1)
          const pos=new T.Vector3(...tip)
          if(orient)pos.sub(new T.Vector3(...r.joints[0])).applyQuaternion(new T.Quaternion(...r[orient]).normalize().invert())
          return pos
        })
        return points[1].sub(points[0]).distanceTo(points[3].sub(points[2]))*hz
      }
      return {hz,relativeMps:delta('tip','parent'),torsoMps:delta('tip','torso'),worldMps:delta('tip'),skinMps:delta('skin')}
    })
    if(travel)assert.ok(Math.abs(edgeRates[0].relativeMps-stats.seam.velocityGapMps)<1e-7)
    const stop={'hoa-luan':[68,104],'loi-giang':[231,267]}[id]
    const quiet=stop?[.2,.3,.4].map(relativeLengthsPerSec=>({relativeLengthsPerSec,
      range:quietWindow(trace,{mark:stop[0],end:stop[1],holdSeconds:.1,carryMps:.6,relativeLengthsPerSec})})):null
    info.channels[c.id]={...stats,events,witness,quiet,edgeRates,skinPeak:skin.relativePeak,torsoPeak:torso.relativePeak}
    traces[c.id]={rows:sequence,steps:steps.map((s,j)=>({...s,torsoMm:torso.steps[j].relativeMm,
      skinMm:skin.steps[j].relativeMm,skinWorldMm:skin.steps[j].worldMm}))}
  }
  writeFileSync(join(out,id+'.json'),JSON.stringify(traces))
  const max=Object.entries(info.channels).sort((a,b)=>b[1].relativePeak.relativeMm-a[1].relativePeak.relativeMm)[0]
  console.log(id,info.tracks,max[0],max[1].relativePeak)
  mixer.stopAllAction()
  mixer.uncacheClip(clip)
}
writeFileSync(join(out,'secondary.json'),JSON.stringify(report,null,2))
