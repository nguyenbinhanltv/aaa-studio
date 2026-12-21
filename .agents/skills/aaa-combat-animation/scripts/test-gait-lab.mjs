// With no argument only synthetic fixtures are needed. Pass the base export
// from ff9599b to include the full CSV/JSON/BVH and corruption tests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {readLab,auditLab} from './gait-lab.mjs'
import {afterContact,cyclicSmooth,derivative,extent,flightArc,gravity,segmentCentre} from './gait-mass.mjs'

const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<=eps,a+' != '+b)
const fixture={hips:[0,1,0],neck:[0,1,0],head_end:[0,1,0],L5:[0,1,0],lower_chest:[0,1,0]}
for(const s of ['.L','.R']){
  for(const key of ['upper_arm','forearm','hand','thigh','shin','foot','toe','calc','mid','MTP2','tip2']){
    fixture[key+s]=[0,1,0]
  }
  fixture['hand'+s+'_end']=fixture['toe'+s+'_end']=[0,1,0]
}
for(const model of ['lab20','proxy14']){
  close(segmentCentre(fixture,model)[1],1)
  const shifted={...fixture,'hand.L_end':[1,1,0]}
  close(segmentCentre(shifted,model)[0],.003)
  assert.throws(()=>segmentCentre({...fixture,neck:null},model))
}
assert.throws(()=>segmentCentre(fixture,'auto'))
assert.throws(()=>segmentCentre({...fixture,L5:undefined},'lab20'))
assert.deepEqual(extent([3,-1,3]),{min:-1,max:3,range:4,firstMin:1,firstMax:0})
assert.throws(()=>extent([1,NaN]))
const impulse=cyclicSmooth([1,0,0,0,0,0,0,0],1)
close(impulse[1],impulse.at(-1))
close(impulse.reduce((s,x)=>s+x),1)
close(derivative([0,.001,0],60,2)[1],-7.2)
close(derivative([0,.001,0],120,2)[1],-28.8)
assert.deepEqual(derivative([0,1,2],60,1),[null,60,null])
for(const hz of [60,120,240]){
  const y=Array.from({length:hz/10+1},(_,i)=>1+.6*i/hz-gravity/2*(i/hz)**2)
  close(flightArc(y,hz).peakAbsMm,0)
  close(derivative(y,hz,2)[2],-gravity)
  y[2]+=.002
  close(flightArc(y,hz).peakAbsMm,2)
}
assert.throws(()=>flightArc([1,2],60))

const folder=process.argv[2]
if(folder){
  const result=readLab(folder)
  assert.equal(result.length,10)
  const select=id=>result.find(r=>r.id===id)
  const walk=select('F01_walk'),run=select('F01_run')
  close(walk.at50ms.feet[0].fz,-44.86884,1e-4)
  close(walk.at50ms.feet[1].fz,63.75025,1e-4)
  close(walk.at50ms.feet[0].externalKneeXNm,18.82057,1e-4)
  close(walk.at50ms.feet[0].forward10mmDeltaNm,-2.7834,1e-4)
  assert.equal(run.states.flight,12)
  assert.equal(run.unloaded,14)
  assert.ok(run.at50ms.vy<0&&run.at50ms.verticalBW>1)
  close(run.impulseNs[1],run.massKg*gravity*run.frames/60)
  const read=name=>readFileSync(join(folder,name),'utf8')
  const c=JSON.parse(read('data.json')).clips.find(c=>c.id===run.id)
  const reject=change=>{
    const bad=structuredClone(c)
    change(bad)
    assert.throws(()=>auditLab(bad))
  }
  assert.doesNotThrow(()=>auditLab(c))
  reject(x=>x.frames[0].d.L_cop_x=0)
  reject(x=>x.frames[3].d.L_Fy+=1)
  reject(x=>x.frames[3].d.L_cop_z+=.01)
  const displaced=structuredClone(c)
  const d=displaced.frames[3].d
  d.cop_z+=1
  d.L_cop_z+=1
  d.Mzy_Nm+=d.Fy
  assert.throws(()=>auditLab(displaced),/outside support/)
  reject(x=>x.frames[3].p.hips[0]+=1)
  reject(x=>x.frames[3].d.ref_y+=.001)
  reject(x=>x.frames.at(-1).d.t_s=0)
  reject(x=>x.frames.push(x.frames[0]))
  reject(x=>x.fps=30)
  const bvh=read(c.id+'.bvh'),csv=read(c.id+'.csv')
  assert.throws(()=>auditLab(c,bvh.replace(/Frame Time:.*/,'Frame Time: 0.0333')),/BVH step/)
  assert.throws(()=>auditLab(c,bvh.replace(/(Frame Time:.*\r?\n)\S+/,'$1'+'12345')),/Projected sole/)
  assert.throws(()=>auditLab(c,bvh,csv.replace('53.5','54.5')),/CSV/)
  console.log('Lab reference OK · ten synchronized exports and negative cases')
}
console.log('Gait mass OK · weight normalization, cyclic smoothing, derivatives, airborne arc')

const lows=[0,0,.003,.0007,0,0,0,0,0,.003,0]
const y=lows.map((_,i)=>1-i/60)
const events=afterContact(lows,y,60)
assert.deepEqual(events.map(e=>[e.contact,e.at]),[[4,7],[10,null]])
close(events[0].vy,-1)
assert.equal(events[1].vy,null)
assert.throws(()=>afterContact(lows,y,30),/Resample/)
console.log('Contact clock OK · initial support, delayed touchdown, incomplete tail')

if(process.argv[3]){
  const report=JSON.parse(readFileSync(process.argv[3],'utf8'))
  const {clips,proxies}=report
  assert.equal(proxies.model,'proxy14')
  assert.equal(proxies.force,null)
  assert.equal(proxies.cop,null)
  for(const [name,count] of [['walk',0],['jog',8],['walk_jog',8]]){
    const {rates,rows}=clips[name]
    assert.deepEqual(rates.map(r=>r.hz),[60,120,240])
    for(const r of rates){
      assert.equal(r.flights.length,count)
      assert.ok(r.flights.every(f=>Number.isFinite(f.arc?.peakAbsMm)))
      for(const side of ['L','R'])assert.ok(r.at50ms[side].length>0)
    }
    for(const side of ['L','R']){
      const observed=afterContact(rows.map(v=>v[side].low),rows.map(v=>v.centre[1]),60)
      assert.deepEqual(observed,rates[0].at50ms[side])
    }
  }
  const {rows,rates:[base,,fine]}=clips.jog
  const event=base.at50ms.L[0]
  assert.deepEqual([event.contact,event.at],[36,39])
  assert.ok(derivative(rows.map(v=>v.centre[1]),60,1)[3]>0&&event.vy<0)
  close(fine.hipXYRangeMm[0],19.876,.01)
  close(fine.centreXYRangeMm[0],8.794,.01)
  assert.ok(base.floor.minMm>-.01&&fine.floor.minMm<-.1)
  console.log('HIYUKI OK · three approved takes, touchdown clock and subframe checks')
}
