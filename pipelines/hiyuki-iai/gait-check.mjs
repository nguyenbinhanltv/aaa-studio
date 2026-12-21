// Independent playback check on the serialized studies. No renderer or audio.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {fitCollar} from '../../projects/studio-demo/content/characters/hiyuki-katana/fit.ts'
import {bindWalk} from './walk.mjs'

const folder=process.argv[2]
const report=JSON.parse(readFileSync(join(folder,'report.json')))
const file=readFileSync('public/assets/hiyuki/HIYUKI.glb')
assert.equal(createHash('sha256').update(file).digest('hex'),report.model)
const loader=new GLTFLoader()
loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new T.Texture()}))
const {scene,animations}=await loader.parseAsync(Uint8Array.from(file).buffer,'')
fitCollar(scene)
const bone=n=>scene.getObjectByName(n)
const shoe=bone('body_00001001_1'), attr=shoe.geometry.attributes.position
const point=i=>shoe.getVertexPosition(i,new T.Vector3()).applyMatrix4(shoe.matrixWorld)
const position=n=>bone(n).getWorldPosition(new T.Vector3())
const sides=['L','R']
const patches=sides.map((_,side)=>{
  const ids=[]
  for(let i=0;i<attr.count;i++)if((attr.getX(i)>0?0:1)===side && attr.getY(i)<.13)ids.push(i)
  // Partition the rest mesh in metres. Only a material point retained across
  // consecutive samples counts toward the rolling-contact slip estimate.
  return ids.map(i=>({i,zone:attr.getZ(i)<.015?'heel':attr.getZ(i)<.105?'ball':'tip'}))
})
function low(side){
  let y=Infinity,marker
  for(const candidate of patches[side]){
    const h=point(candidate.i).y
    if(h<y){y=h;marker=candidate}
  }
  return {...marker,y}
}
const transition=bindWalk(scene,...['walk','idle'].map(n=>animations.find(c=>c.name===n)))
const stats={idle:{low:Infinity,gap:-Infinity}}
for(let k=-28;k<=252;k++){
  transition(k/2,'blend')
  const y=Math.min(low(0).y,low(1).y)*1000
  stats.idle.low=Math.min(stats.idle.low,y)
  stats.idle.gap=Math.max(stats.idle.gap,y)
}
assert.ok(stats.idle.gap<.1 && stats.idle.low>-.1)
const mixer=new T.AnimationMixer(scene)
let originalWalk
const tips=[]
scene.traverse(o=>{if(o.isBone && /^(hair_|cape_|ribbon_).*(_CharakitEnd|_6)$/.test(o.name))tips.push(o)})
assert.ok(tips.length)
for(const name of ['walk','walk-study','jog','mix']){
  const data=JSON.parse(gunzipSync(readFileSync(join(folder,name+'.json.gz'))))
  if(name==='walk')originalWalk=data
  if(name==='walk-study'){
    const protectedTracks=take=>take.clip.tracks.filter(t=>t.name!=='hips.position')
    assert.deepEqual(protectedTracks(data),protectedTracks(originalWalk))
    assert.deepEqual(data.weights,originalWalk.weights)
    assert.deepEqual(data.travel,originalWalk.travel)
  }
  const clip=T.AnimationClip.parse(data.clip)
  const action=mixer.clipAction(clip).setLoop(T.LoopRepeat,Infinity).play()
  action.paused=true
  const sample=t=>{
    action.time=t%clip.duration
    mixer.update(0)
    scene.updateMatrixWorld(true)
  }
  const count=Math.round(clip.duration*240)
  const last=[],lastTip=[]
  const r={above:0,low:Infinity,gap:-Infinity,secondaryMm:0,shoe:[],pinAboveMm:0}
  const chart=[[],[]]
  const speeds=[[],[]]
  const rows=['t,left_mm,right_mm,left_zone,right_zone,hip_mm']
  for(let k=0;k<count;k++){
    const t=k/240
    sample(t)
    const f=k>>2, z=T.MathUtils.lerp(data.travel[f],data.travel[f+1],k%4/4)
    const pair=[low(0),low(1)]
    pair.forEach((p,j)=>chart[j].push([70+880*k/count,245-190*Math.min(1,p.y/.2)]))
    const y=Math.min(...pair.map(p=>p.y))*1000
    r.low=Math.min(r.low,y)
    r.gap=Math.max(r.gap,y)
    if(y>.5)r.above++
    for(let j=0;j<2;j++){
      const cur=pair[j]
      if(cur.y<=.0005){
        const p=point(cur.i)
        p.z+=z
        r.pinAboveMm=Math.max(r.pinAboveMm,point(j?2097:322).y*1000)
        if(last[j]?.i===cur.i)
          speeds[j].push(240*Math.hypot(p.x-last[j].p.x,p.z-last[j].p.z))
        last[j]={i:cur.i,p}
      }else last[j]=null
    }
    if(k%4===0)tips.forEach((o,i)=>{
      const p=o.getWorldPosition(new T.Vector3())
      if(lastTip[i]){
        const delta=p.distanceTo(lastTip[i])*1000
        if(delta>r.secondaryMm)Object.assign(r,{secondaryMm:delta,joint:o.name,at:t})
      }
      lastTip[i]=p
    })
    const mid=(position('upper_legL').y+position('upper_legR').y)*500
    rows.push([t.toFixed(6),...pair.map(p=>(p.y*1000).toFixed(4)),...pair.map(p=>p.zone),mid.toFixed(3)].join(','))
  }
  r.shoe=speeds.map(v=>{
    v.sort((a,b)=>a-b)
    return {sameVertex:v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)]}
  })
  // Repeat across wrap and seek discontinuously.
  sample(.125)
  const a=position('footL')
  sample(clip.duration*.77)
  sample(clip.duration+.125)
  assert.ok(position('footL').distanceTo(a)<1e-6)
  // Cross the actual mixer loop repeatedly, with the playback clock at
  // half and full rate. Compare the resulting pose with a direct seek.
  for(const rate of [.5,1]){
    action.paused=false
    action.time=0
    action.setEffectiveTimeScale(rate)
    const frames=Math.round(clip.duration*60/rate)
    for(let lap=1;lap<=10;lap++){
      for(let j=0;j<frames;j++)mixer.update(1/60)
      mixer.update(.125/rate)
      assert.ok(position('footL').distanceTo(a)<.00005,name+' loop '+lap)
      mixer.update((clip.duration-.125)/rate)
    }
    action.paused=true
  }
  // Perturb the local shoe geometry only in memory. Check that the skinned
  // measurement notices an uncalibrated 8 mm spacer and restore before replay.
  sample(0)
  const before=low(0).y
  const original=patches[0].map(({i})=>attr.getY(i))
  try{
    patches[0].forEach(({i},k)=>attr.setY(i,original[k]-.008))
    r.spacerDifferenceMm=(before-low(0).y)*1000
    assert.ok(r.spacerDifferenceMm>7.5 && r.spacerDifferenceMm<8.5)
  }finally{
    patches[0].forEach(({i},k)=>attr.setY(i,original[k]))
  }
  assert.ok(Math.abs(low(0).y-before)<1e-8)
  assert.ok(Math.abs(r.gap-report.takes[name].tests.at(-1).summary.gap)<.01)
  assert.ok(r.secondaryMm<50,'Inspect '+r.joint+' at '+r.at+'s')
  if(name==='walk-study')assert.equal(r.above,0)
  stats[name]=r
  const svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 300" font-family="Segoe UI, sans-serif" fill="#e7f4ff">',
    '<rect width="1000" height="300" fill="#142339"/>',
    '<text x="70" y="31" font-size="18">HIYUKI · '+name+' · Độ cao đế (mm)</text>',
    '<text x="690" y="31" fill="#64e6cc">Chân trái</text><text x="820" y="31" fill="#ffbe78">Chân phải</text>']
  for(let i=0;i<=4;i++){
    const y=245-i*47.5
    svg.push('<path stroke="#395675" d="M70 '+y+'h880"/><text x="25" y="'+(y+4)+'">'+i*50+'</text>')
    svg.push('<text x="'+(60+i*220)+'" y="276">'+(i*clip.duration/4).toFixed(2)+' s</text>')
  }
  chart.forEach((line,j)=>svg.push('<polyline fill="none" stroke="'+(j?'#ffbe78':'#64e6cc')+'" stroke-width="2" points="'+
    line.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ')+'"/>'))
  writeFileSync(join(folder,name+'.svg'),svg.join('\n')+'</svg>')
  writeFileSync(join(folder,name+'.csv'),rows.join('\n')+'\n')
  mixer.stopAllAction()
  console.log(name,r)
}
writeFileSync(join(folder,'playback.json'),JSON.stringify(stats,null,2))
