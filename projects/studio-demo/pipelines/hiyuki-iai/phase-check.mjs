// Run after gait-study and gait-check. Model waiting for an authored response,
// with no assumption that playback can enter the baked clip at arbitrary poses.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {clock,mixSeconds} from './gait-jog.mjs'
import {coverage} from '../../../../.agents/skills/aaa-combat-animation/scripts/coverage.mjs'

const dir=process.argv[2]
const read=name=>readFileSync(join(dir,name),'utf8')
const csv=name=>read(name+'.csv').trim().split(/\r?\n/).slice(1).map(line=>{
  const [t,L,R]=line.split(',').slice(0,3).map(Number)
  assert.ok([t,L,R].every(Number.isFinite))
  return {t,L,R,state:L<=.5?R<=.5?'LR':'L':R<=.5?'R':'air'}
})
const unpack=file=>JSON.parse(gunzipSync(readFileSync(file)))
const installed=unpack('projects/studio-demo/content/characters/hiyuki-performance/gait.json.gz')
const base=unpack('projects/studio-demo/content/characters/hiyuki-performance/acting.json.gz').find(t=>t.clip.name==='walk')
for(const [key,name] of [['walk-study','walk'],['jog','jog'],['mix','walk_jog']]){
  const generated=unpack(join(dir,key+'.json.gz')),active=installed.find(t=>t.clip.name===name)
  assert.deepEqual(active.travel,generated.travel)
  assert.deepEqual(active.weights,generated.weights)
  assert.equal(active.clip.duration,generated.clip.duration)
  const tracks=new Map([...(name==='walk'?base.clip.tracks:[]),...active.clip.tracks].map(t=>[t.name,t]))
  assert.equal(tracks.size,generated.clip.tracks.length)
  for(const track of generated.clip.tracks){
    for(const field of ['times','values'])assert.deepEqual(Float32Array.from(tracks.get(track.name)[field]),Float32Array.from(track[field]))
  }
}
const mix=csv('mix'), hz=240
assert.equal(mix.length,Math.round(mixSeconds*hz))
const times=frame=>{
  let lo=0,hi=mixSeconds
  for(let k=0;k<50;k++){
    const mid=(lo+hi)/2
    if(clock(mid,'mix').f<frame)lo=mid
    else hi=mid
  }
  return hi
}
const out={}
for(const [mode,first,start,end,rate] of [['walk-study',42,53,59,30],['jog',154,165,171,40]]){
  const source=csv(mode)
  const entry=times(first),transfer=times(start),exit=times(end)
  const subset=mix.filter((_,i)=>i/hz>=transfer&&i/hz<=exit)
  assert.ok(subset.length&&subset.every(row=>row.state==='L'))
  assert.ok(Math.abs(mix.at(-1).t+1/hz-mixSeconds)<1e-6)
  const check=(t,layer)=>clock(t,'mix')[layer]
  assert.equal(check(entry-.001,'upper'),mode==='jog'?1:0)
  assert.notEqual(check(entry+.001,'upper'),check(entry-.001,'upper'))
  assert.equal(check(transfer-.001,'lower'),mode==='jog'?1:0)
  assert.notEqual(check(transfer+.001,'lower'),check(transfer-.001,'lower'))
  assert.equal(check(exit+.001,'lower'),mode==='jog'?0:1)
  const cycleSeconds=28/rate
  const requests=Array.from({length:8},(_,i)=>i/8)
  const gates=[{entry:(first%28)/28,support:'L',transferSeconds:transfer-entry}]
  const result=coverage({cycleSeconds,requests,gates})
  const late=coverage({cycleSeconds,gates,requests:[gates[0].entry+1/(hz*cycleSeconds)]})
  assert.ok(Math.abs(late.rows[0].L.waitSeconds-(cycleSeconds-1/hz))<1e-8)
  for(const row of result.rows)row.requestState=source[Math.round(row.request*cycleSeconds*hz)].state
  assert.equal(result.R.available,0)
  out[mode]={cycleSeconds,entry,transfer,exit,responseFoot:mix[Math.round(entry*hz)].state,
    samples:subset.length,oneSampleLate:late.rows[0].L,...result}
  console.log(mode,entry,transfer,exit,subset.length,result.rows.map(r=>r.requestState),result.L)
}
writeFileSync(join(dir,'phase.json'),JSON.stringify(out,null,2))
