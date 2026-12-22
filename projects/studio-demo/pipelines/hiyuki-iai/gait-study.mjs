// node projects/studio-demo/pipelines/hiyuki-iai/gait-study.mjs work/<new-folder>
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {contacts,period} from './walk.mjs'
import {fitCollar} from '../../content/characters/hiyuki-katana/fit.ts'
import {auditGait} from '../../../../.agents/skills/aaa-combat-animation/scripts/gait.mjs'
import {bindJog,clock,mixSeconds} from './gait-jog.mjs'

const out=resolve(process.argv[2]??'work/hiyuki-gait-study')
assert.equal(resolve(out,'..'),resolve('work'),'Use a fresh child directory of work')
const bytes=readFileSync('public/assets/hiyuki/HIYUKI.glb')
const data=readFileSync('projects/studio-demo/content/characters/hiyuki-performance/acting.json.gz')
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(bytes),'06c131c7d3e6df33fb41ba932b5cb6854bc01fa1c3eb71f117844cc23960c68d')
assert.equal(sha(data),'9f1731529384409330c5a7ff33ba0fbae96508bdb5b2adbf8a2d07761b64e62f')
mkdirSync(out)
const loader=new GLTFLoader()
loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new T.Texture()}))
const {scene}=await loader.parseAsync(Uint8Array.from(bytes).buffer,'')
fitCollar(scene)
const bone=n=>scene.getObjectByName(n)
const mesh=bone('body_00001001_1'),pos=mesh.geometry.attributes.position,feet=[[],[]]
for(let i=0;i<pos.count;i++)if(pos.getY(i)<.13)feet[pos.getX(i)>0?0:1].push(i)
const vertex=i=>mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld)
const v=new T.Vector3()
function sole(side){
  let low=Infinity
  for(const i of feet[side])low=Math.min(low,mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).y)
  return low
}
const jog=bindJog(scene,sole,vertex)
const entry=JSON.parse(gunzipSync(data)).find(e=>e.clip.name==='walk')
const baseline=T.AnimationClip.parse(entry.clip)
const hips=bone('hips')
const lanes=clip=>clip.tracks.map(track=>{
  const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(track.name)
  const field=bone(nodeName)[propertyName]
  const interpolator=track.createInterpolant()
  return {track,field,sample:t=>field.fromArray(interpolator.evaluate(t))}
})
function pose(channels,t){
  for(const ch of channels)ch.sample(t)
  scene.updateMatrixWorld(true)
}
const source=lanes(baseline)
const report={model:sha(bytes),performance:sha(data),takes:{}}
const wrap=(x,n)=>x-Math.floor(x/n)*n

// Replay exact local keys. Keep the acting tracks untouched for the Walk comparison.
function build(mode) {
  const clip=baseline.clone()
  clip.name=mode
  const count=mode==='jog'?336:Math.round(mixSeconds*120)
  clip.duration=count/120
  const keys=lanes(clip)
  const gaze=source.filter(({track})=>/^eye[LR]\.quaternion$/.test(track.name))
  const times=[],values=keys.map(()=>[])
  let maxReach=0,at=0
  for(let k=0;k<=count;k++){
    const t=k/120,state=clock(t,mode)
    pose(source,state.f/30)
    // Remove just the residual acting rotation, preserving cyclic torso swing.
    const tail=T.MathUtils.smoothstep(t,clip.duration-.45,clip.duration)
    if(tail>0)for(const ch of source){
      if(!/^(upperChest|head|neck)\.quaternion$/.test(ch.track.name))continue
      const q=ch.field.clone()
      ch.sample((mode==='jog'?112:224)/30)
      const end=ch.field.clone().normalize()
      ch.sample(0)
      const delta=ch.field.clone().normalize().multiply(end.invert())
      ch.field.copy(q).premultiply(new T.Quaternion().slerp(delta,tail))
    }
    for(const ch of gaze){
      ch.sample(t)
      const q=ch.field.clone()
      ch.sample(0)
      ch.field.slerp(q,T.MathUtils.smoothstep(clip.duration-t,0,.4))
    }
    const error=jog(state)
    if(error>maxReach){maxReach=error;at=t}
    times.push(t)
    keys.forEach(({field},i)=>values[i].push(...field.toArray()))
  }
  keys.forEach(({track},i)=>{
    track.times=Float32Array.from(times)
    track.values=Float32Array.from(values[i])
    track.optimize()
  })
  console.log(mode,'reach mm',maxReach*1000,'at',at)
  return {clip,maxReach,at}
}

// Add only vertical hip keys between existing samples, measured on the baked shoe.
function refine(clip,mode='walk'){
  const next=clip.clone(), keys=lanes(clip)
  const track=next.tracks.find(tr=>tr.name==='hips.position')
  const times=[],values=[]
  const count=Math.round(clip.duration*240)
  const step=mode==='walk'?4:2
  let added=0
  for(let k=0;k<=count;k++){
    const t=k/240
    pose(keys,t)
    if(k%4 && clock(t,mode).lower===0){
      const y=Math.min(sole(0),sole(1))
      if(Math.abs(y)>=.00015){
        const world=hips.getWorldPosition(new T.Vector3())
        world.y-=y
        hips.position.copy(hips.parent.worldToLocal(world))
        added++
      }else if(k%step)continue
    }else if(k%step)continue
    times.push(t)
    values.push(...hips.position.toArray())
  }
  track.times=Float32Array.from(times)
  track.values=Float32Array.from(values)
  next.name=mode==='walk'?'walk-study':mode
  return {clip:next,added}
}

function readFoot(side,state){
  const {f,lower}=state
  const low=sole(side)
  const pin=side?2097:322
  const phase=wrap(f+4.2+side*14,28)/28
  const walk=contacts.some(([id,,,,a,b])=>pin===id && wrap(f-a+1e-6,period)<=b-a+2e-6)
  const down=lower===0?walk:phase<=.35+1e-7
  const point=vertex(pin).toArray()
  return {low,...(down?{pin:String(pin),point}:{})}
}
function measure(clip,mode,hz){
  const keys=lanes(clip),count=Math.round(clip.duration*hz)
  const rows=[]
  const angles=[[],[]]
  const p=name=>bone(name).getWorldPosition(new T.Vector3())
  // Begin midway through a swing so a plant crossing clip zero stays continuous.
  const start=Math.round((mode==='walk' ? .25 : .19)*hz)
  for(let k=start;k<start+count;k++){
    const t=k/hz,state=clock((k%count)/hz,mode)
    if(k>=count)state.travel+=clock(clip.duration,mode).travel
    pose(keys,(k%count)/hz)
    const row={t,travel:[0,0,state.travel],L:readFoot(0,state),R:readFoot(1,state)}
    for(const [i,s] of ['L','R'].entries()){
      const m=p('lower_leg'+s)
      angles[i].push(180-p('upper_leg'+s).sub(m).angleTo(p('foot'+s).sub(m))*180/Math.PI)
    }
    rows.push(row)
  }
  const stats=auditGait(rows,{enter:.0005,leave:.0005})
  const spans=stats.feet.flatMap(f=>f.spans)
  const air=stats.floor.flight
  const wrapped=air.length>1 && air[0][0]===0 && air.at(-1)[1]===count-1
  const summary={hz,low:stats.floor.minMm,gap:stats.floor.maxMm,at:rows[stats.floor.maxAt].t,
    drift:Math.max(...spans.map(s=>s.driftMm??0)),pins:spans.length,
    flight:air.length-Number(wrapped),knees:angles.map(a=>[Math.min(...a),Math.max(...a)])}
  console.log(clip.name,JSON.stringify(summary))
  return {summary,stats,start}
}
const adjusted=refine(baseline)
for(const mode of ['walk','walk-study','jog','mix']){
  const candidate=mode==='walk'?{clip:baseline}:mode==='walk-study'?adjusted:build(mode)
  const {clip,...details}=mode==='mix'?{...candidate,...refine(candidate.clip,mode)}:candidate
  assert.ok(clip.validate())
  const serialized=T.AnimationClip.toJSON(clip)
  const copy=T.AnimationClip.parse(serialized)
  const type=mode==='walk-study'?'walk':mode
  const tests=[60,120,240].map(hz=>measure(copy,type,hz))
  const seamDeg=Math.max(...copy.tracks.filter(t=>t.name.endsWith('.quaternion')).map(({values})=>
    new T.Quaternion().fromArray(values).normalize().angleTo(
      new T.Quaternion().fromArray(values,values.length-4).normalize())*180/Math.PI))
  assert.ok(seamDeg<.01,mode+' angular seam '+seamDeg)
  report.takes[mode]={...details,seamDeg,tests}
  const travel=Array.from({length:Math.round(clip.duration*60)+1},(_,k)=>clock(k/60,type).travel)
  const weights=Object.fromEntries(Object.entries(entry.weights).map(([key,values])=>[key,
    travel.map((_,k)=>type==='walk'?values[k]:T.MathUtils.lerp(values[0],values[k],
      T.MathUtils.smoothstep(clip.duration-k/60,0,.4)))]))
  writeFileSync(join(out,mode+'.json.gz'),gzipSync(JSON.stringify({clip:serialized,travel,weights})))
}
writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2))
const checks=name=>report.takes[name].tests.at(-1).summary
assert.ok(checks('walk').pins===24 && checks('walk').gap>2)
assert.ok(checks('walk-study').gap<.2 && checks('walk-study').drift<.11)
for(const [name,count] of [['jog',8],['mix',16]]){
  const r=checks(name)
  assert.equal(r.flight,8)
  assert.equal(r.pins,count)
  assert.ok(r.low>-.5 && r.drift<.5 && r.knees.every(([min,max])=>min>3 && max<110))
  assert.ok(report.takes[name].maxReach<1e-6)
  assert.ok(report.takes[name].tests.every(t=>t.stats.feet.every(f=>f.missed===0)))
}
