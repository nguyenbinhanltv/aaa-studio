// node projects/studio-demo/pipelines/hiyuki-iai/gait-mass-study.mjs > work/<report>.json
// Kinematic check on the shipped takes. No force plate, no target CoP.
import assert from 'node:assert/strict'
import {AnimationMixer,LoopOnce,Vector3,MathUtils} from 'three'
import {studyInput} from './study-input.mjs'
import {auditGait} from '../../../../.agents/skills/aaa-combat-animation/scripts/gait.mjs'
import {afterContact,extent,segmentCentre,flightArc} from '../../../../.agents/skills/aaa-combat-animation/scripts/gait-mass.mjs'

const {scene,takes,report}=await studyInput()
assert.equal(report.model.slice(0,12),'06c131c7d3e6','Recalibrate the sole and head on this model')
const mixer=new AnimationMixer(scene)
scene.updateMatrixWorld(true)
const node=n=>scene.getObjectByName(n)
const head=node('Head'),shoe=node('body_00001001_1')
const v=new Vector3()
function vertex(mesh,i){
  return mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
}
const ids=mesh=>Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>i)
function farthest(mesh,range,key){
  let best=-Infinity,index
  for(const i of range){
    const d=vertex(mesh,i)[key]
    if(d>best){best=d;index=i}
  }
  assert.ok(Number.isInteger(index))
  return index
}
const crown=farthest(head,ids(head),'y')
const feet=['L','R'].map(side=>{
  const vertices=ids(shoe).filter(i=>{
    const p=vertex(shoe,i)
    return p.y<.13&&(side==='L'?p.x>0:p.x<0)
  })
  return {side,vertices,tip:farthest(shoe,vertices,'z')}
})
assert.deepEqual(feet.map(f=>f.vertices.length),[1912,1925])
report.proxies={crown,tip:feet.map(f=>f.tip),hand:'middle_distal',model:'proxy14',units:'m',force:null,cop:null}
const bones={hips:'hips',neck:'neck'}
for(const {side:s} of feet){
  for(const [key,bone] of Object.entries({upper_arm:'upper_arm',forearm:'lower_arm',hand:'hand',thigh:'upper_leg',shin:'lower_leg',foot:'foot'})){
    bones[key+'.'+s]=bone+s
  }
  bones['hand.'+s+'_end']='middle_distal'+s
}
const joints=Object.entries(bones).map(([k,n])=>[k,node(n)])
function sample(frame,travel){
  const f=Math.floor(frame)
  const z=MathUtils.lerp(travel[f],travel[f+1]??travel[f],frame-f)
  const p=Object.fromEntries(joints.map(([key,o])=>[key,v.setFromMatrixPosition(o.matrixWorld).toArray()]))
  p.head_end=vertex(head,crown).toArray()
  const row={t:frame/60,travel:[0,0,z],hips:p.hips}
  for(const {side,vertices,tip} of feet){
    p['toe.'+side+'_end']=vertex(shoe,tip).toArray()
    let low=Infinity
    for(const i of vertices)low=Math.min(low,vertex(shoe,i).y)
    row[side]={low}
  }
  row.centre=segmentCentre(p,'proxy14')
  row.centre[2]+=z
  row.hips[2]+=z
  return row
}
function describe(rows,hz){
  const summary=auditGait(rows)
  const range=key=>[0,1].map(k=>extent(rows.map(r=>r[key][k])).range*1000)
  const at50ms={}
  for(const side of ['L','R'])at50ms[side]=afterContact(rows.map(r=>r[side].low),rows.map(r=>r.centre[1]),hz)
  const flights=summary.floor.flight.map(([lo,hi])=>{
    const result={lo,hi}
    if(lo>0&&hi<rows.length-1&&hi-lo>=2){
      result.arc=flightArc(rows.slice(lo,hi+1).map(r=>r.centre[1]),hz)
    }
    return result
  })
  return {hz,at50ms,hipXYRangeMm:range('hips'),centreXYRangeMm:range('centre'),floor:summary.floor,flights}
}
for(const {clip,travel} of takes.filter(t=>t.travel)){
  const action=mixer.clipAction(clip).setLoop(LoopOnce,1).play()
  assert.equal(action.getClip(),clip)
  action.paused=true
  const take=report.clips[clip.name]={rates:[]}
  for(const hz of [60,120,240]){
    const rows=Array.from({length:(travel.length-1)*hz/60},(_,i)=>{
      const frame=i*60/hz
      action.time=i/hz
      mixer.update(0)
      scene.updateMatrixWorld(true)
      return sample(frame,travel)
    })
    if(hz===60)take.rows=rows
    else for(let i=0;i<take.rows.length;i++)assert.deepEqual(rows[i*hz/60],take.rows[i])
    if(hz===120&&clip.name==='walk')take.previewHalfFrames=rows.slice(0,224).filter((_,i)=>i%2===1)
    take.rates.push(describe(rows,hz))
  }
  mixer.stopAllAction()
}
assert.equal(Object.keys(report.clips).length,3)
console.log(JSON.stringify(report))
