// Stress test an independent point chain with the measured attachment as input.
// No keyed secondary transforms are driven. Output is diagnostic, never exported.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {settle} from '../../../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs'
const dir=process.argv[2]
const data=JSON.parse(readFileSync(join(dir,'walk_jog.json')))
const offset=(points,z)=>points.map(([x,y,a])=>[x,y,a+z])
const gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const settings={stepHz:120,drag:.9,gravity:[0,-9.81,0],jumpFrame:280,jumpM:3}
const {stepHz,drag,gravity,jumpFrame,jumpM}=settings
const play=(rows,fps,mode,jump='none')=>{
  const seed=rows[0].joints
  const rest=seed.slice(1).map((p,i)=>gap(p,seed[i]))
  let current=seed,previous=seed,maxStretch=0,tick=0
  const samples=[seed.at(-1)]
  for(let display=1;display<=(rows.length-1)*fps/60;display++){
    const target=display*stepHz/fps
    while(tick<target){
      tick++
      const f=tick*60/stepHz,i=Math.floor(f),t=f-i,a=rows[i],b=rows[i+1]??a
      const travel=a.z+t*(b.z-a.z)
      const delta=f>=jumpFrame&&jump!=='none'?jumpM:0
      const center=mode==='center'?travel+delta:0
      const anchor=a.joints[0].map((x,k)=>x+t*(b.joints[0][k]-x))
      anchor[2]+=delta-center
      if(f===jumpFrame&&jump==='rebase'&&mode==='world'){
        current=offset(current,jumpM)
        previous=offset(previous,jumpM)
      }
      const next=settle(current,previous,rest,anchor,1/stepHz,drag,gravity)
      for(let k=0;k<rest.length;k++)maxStretch=Math.max(maxStretch,Math.abs(gap(next[k],next[k+1])-rest[k]))
      previous=current
      current=next
      // Compare at shared 30 Hz display timestamps. Include the jump event.
      if(tick===target&&tick%(stepHz/30)===0)samples.push(offset(current,center-delta).at(-1))
    }
  }
  assert.ok(maxStretch<1e-10)
  return samples
}
const compare=(a,b)=>{
  assert.equal(a.length,b.length)
  const d=a.map((p,i)=>gap(p,b[i])*1000)
  return {maxMm:Math.max(...d),frame60:2*d.indexOf(Math.max(...d))}
}
const results={}
for(const id of ['hair_ponytail_C','cape_front_L','ribbon_L']){
  const {rows}=data[id]
  const world=play(rows,60,'world'),center=play(rows,60,'center')
  for(const fps of [30,120])for(const mode of ['world','center'])
    assert.deepEqual(play(rows,fps,mode),mode==='world'?world:center)
  const r=results[id]={space:compare(world,center),stale:compare(world,play(rows,60,'world','stale')),
    rebase:compare(world,play(rows,60,'world','rebase')),center:compare(center,play(rows,60,'center','stale'))}
  assert.ok(r.stale.maxMm>10&&r.rebase.maxMm<.0001&&r.center.maxMm<.0001)
}
writeFileSync(join(dir,'inertia.json'),JSON.stringify({settings,results},null,2))
console.log(results)
