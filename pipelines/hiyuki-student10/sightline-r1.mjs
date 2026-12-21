// Run on review-r1.mjs output. Offline, no canvas or browser required.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import * as T from 'three'
import {sentinel} from '../../projects/studio-demo/content/effects/hiyuki-anh-liet/sentinel.mjs'
import {cuts,distance} from '../../projects/studio-demo/content/effects/hiyuki-anh-liet/score.mjs'
import {sightline} from '../../.agents/skills/aaa-combat-animation/scripts/sightline.mjs'

const dir=process.argv[2]
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const input=join(dir,'review.json')
const {views,model,motion,fps}=JSON.parse(readFileSync(input))
assert.equal(fps,60)
assert.equal(model,hash('public/assets/hiyuki/HIYUKI.glb'))
assert.equal(motion,hash('projects/studio-demo/content/characters/hiyuki-r1/motion.bin.gz'))
const group=new T.Group(),pose=sentinel(group),blockers=[]
group.traverseVisible(o=>{if(o.isMesh)blockers.push(o)})
assert.ok(blockers.length)
const result={source:hash(input),model,motion,meshes:blockers.length,fps,cuts,views:{},orbit:[]}
const vec=a=>new T.Vector3().fromArray(a)
function restore(row){
  // Studio translates the stage for in-place playback. Recover the translation
  // from one independent joint and check all other projections in stage space.
  const cam=new T.PerspectiveCamera(),m=row.projection
  cam.near=m[14]/(m[10]-1)
  cam.far=m[14]/(m[10]+1)
  cam.projectionMatrix.fromArray(m)
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  cam.matrix.fromArray(row.camera).decompose(cam.position,cam.quaternion,cam.scale)
  cam.updateMatrixWorld()
  const p=row.points.hips
  const shift=vec(p.ndc).unproject(cam).sub(vec(p.stage))
  cam.position.sub(shift)
  cam.updateMatrixWorld()
  for(const {stage,ndc} of Object.values(row.points))
    assert.ok(vec(stage).project(cam).distanceTo(vec(ndc))<1e-7,'Camera mismatch at '+row.frame)
  return cam
}
function measure(row,clip){
  assert.equal(row.fx,false)
  pose(row.frame)
  group.updateMatrixWorld(true)
  const camera=restore(row),p=row.points
  const start=vec(p.katana_gripR.stage),end=vec(p.tip.stage)
  assert.ok(Math.abs(start.distanceTo(end)-.794)<1e-4)
  const base={camera,start,end,width:clip.width,height:clip.height,blockers}
  const count=samples=>sightline({...base,samples})
  const line=count(128),coarse=count(64)
  assert.equal(line.status,'ok')
  assert.equal(sightline({...base,blockers:[]}).blockedPx,0)
  const {states,...lengths}=line
  const encode=states=>states.map(s=>({clear:'.',outside:'-',blocked:'#'})[s]).join('')
  const mask=encode(states)
  const axis=key=>vec(p[key].ndc).toArray().slice(0,2).map((x,i)=>i?(1-x)*clip.height/2:(1+x)*clip.width/2)
  const angle=end.clone().sub(start).angleTo(start.clone().lerp(end,.5).sub(camera.position))
  const landmarks={}
  for(const [label,from,to] of [['shoulders','upper_armL','upper_armR'],['trunk','hips','head'],['arm','upper_armR','katana_gripR']]){
    const span=sightline({...base,start:vec(p[from].stage),end:vec(p[to].stage),samples:128})
    assert.equal(span.status,'ok')
    landmarks[label]={a:axis(from),b:axis(to),blockedFraction:span.blockedFraction,
      mask:encode(span.states)}
  }
  return {frame:row.frame,...lengths,landmarks,mask,a:axis('katana_gripR'),b:axis('tip'),
    axisDeg:Math.min(angle,Math.PI-angle)*180/Math.PI,deltaPx:Math.abs(line.blockedPx-coarse.blockedPx)}
}
for(const key of ['anh-film','anh-wide']){
  const {frames,clip}=views[key]
  assert.equal(frames.length,63)
  assert.ok(frames.every((r,i)=>r.frame===185+i))
  const rows=frames.map(r=>measure(r,clip))
  assert.deepEqual(rows,frames.map(r=>measure(r,clip)))
  const get=f=>rows.find(row=>row.frame===f)
  const summary=cuts.map(mark=>{
    const lead=[-4,-3,-2,-1].map(d=>get(mark+d))
    const worst=lead.reduce((a,b)=>a.blockedPx>b.blockedPx?a:b)
    const sum=k=>lead.reduce((s,r)=>s+r[k],0)
    return {mark,leadBlocked:sum('blockedPx')/(sum('blockedPx')+sum('clearPx')),
      leadClearPx:sum('clearPx')/lead.length,worst:worst.blockedPx?worst.frame:null,atMark:get(mark).blockedFraction}
  })
  result.views[key]={clip,rows,summary}
  console.log(key,'max delta px',Math.max(...rows.map(r=>r.deltaPx)))
  console.table(summary.map(r=>Object.fromEntries(Object.entries(r).map(([k,x])=>[k,x===null?null:Number(x.toFixed(3))]))))
}
// One-factor counterfactual: rotate the entire camera path about the stationary
// suit. No changes to poses, optics, clock or production camera. Test all cuts.
const pivot=new T.Vector3(0,0,distance)
const {frames,clip}=views['anh-film']
for(const yaw of [-20,-10,0,10,20]){
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw*Math.PI/180)
  const leads=cuts.map(mark=>{
    let clear=0,blocked=0,outside=0
    for(const row of frames.slice(mark-4-185,mark-185)){
      pose(row.frame)
      group.updateMatrixWorld(true)
      const camera=restore(row)
      camera.position.sub(pivot).applyQuaternion(q).add(pivot)
      camera.quaternion.premultiply(q)
      const r=sightline({camera,blockers,width:clip.width,height:clip.height,samples:128,
        start:vec(row.points.katana_gripR.stage),end:vec(row.points.tip.stage)})
      assert.equal(r.status,'ok')
      clear+=r.clearPx
      blocked+=r.blockedPx
      outside+=r.outsidePx
    }
    return {mark,clearPx:clear/4,blockedPx:blocked/4,outsidePx:outside/4}
  })
  if(!yaw)for(const [i,r] of leads.entries())
    assert.ok(Math.abs(r.clearPx-result.views['anh-film'].summary[i].leadClearPx)<1e-6)
  result.orbit.push({yaw,leads})
  console.log('yaw',yaw,'clear px',leads.map(x=>x.clearPx.toFixed(1)).join(' '),'outside',leads.reduce((s,x)=>s+x.outsidePx,0))
}
writeFileSync(join(dir,'sightline.json'),JSON.stringify(result,null,2))
