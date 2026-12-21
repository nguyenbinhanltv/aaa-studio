import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {kit,gate,request,sequences,score} from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'
import {poses} from './poses.mjs'
const dir='work/hiyuki-combat/'
const trace=JSON.parse(readFileSync(dir+'trace.json'))
const loader=new GLTFLoader()
loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new T.Texture()}))
const {scene,animations}=await loader.parseAsync(Uint8Array.from(readFileSync(dir+'Hiyuki.glb')).buffer,'')
const mixer=new T.AnimationMixer(scene)
const V=(...a)=>new T.Vector3(...a)
const get=n=>scene.getObjectByName(n),P=n=>get(n).getWorldPosition(V())
const blade=get('katana'),meshes=[]
scene.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)})
assert.equal(animations.length,16)
const logs={}
function planted(id,side,f){
 if(id==='IN')return f>=43
 if(id==='OUT')return f<=36
 const swing=poses[id][side]
 if(!swing)return true
 if(id==='A3'&&side==='left')return f<=13||f>=50
 if(id==='S1')return side==='right'?f<=2||f>=23:f<=8||f>=21
 return f<=swing[0]||f>=swing[1]
}
const full=process.argv.includes('--full')
for(const clip of animations){
 const id=clip.name.slice(4),meta=kit[id],rows=trace[id]
 assert.equal(Math.round(clip.duration*60),meta.n)
 const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
 action.clampWhenFinished=true
 let err=0,grip=0,minHead=10,minY=10,minTip=10,mesh='',footError=0,maxAngle=0,worst='',tipSpeed=0,secondary=0
 const hair=['hair_ponytail_C_6','cape_back_L_6','cape_back_R_6']
 const anchors=[]
 let previous,old,drift=0
 for(let f=0;f<=meta.n;f++){
  action.paused=false;action.time=f/60;mixer.update(0);scene.updateMatrixWorld(true)
  const row=rows[f]
  const actual=blade.localToWorld(V(-.00025947,-.1604652,-.7942165))
  const base=blade.getWorldPosition(V())
  err=Math.max(err,actual.distanceTo(V(...row.tip)),base.distanceTo(V(...row.base)))
  for(const [i,n] of ['footR','footL'].entries()){
    const foot=P(n)
    footError=Math.max(footError,foot.distanceTo(V(...row.feet[i])))
    if(planted(id,i?'left':'right',f)){
      anchors[i]??=foot
      drift=Math.max(drift,foot.distanceTo(anchors[i]))
    }else anchors[i]=null
  }
  grip=Math.max(grip,row.grip);minHead=Math.min(minHead,row.skull);minTip=Math.min(minTip,actual.y)
  if(previous)tipSpeed=Math.max(tipSpeed,actual.distanceTo(previous)*60)
  previous=actual
  const positions=hair.map(n=>P(n))
  if(old)for(let i=0;i<hair.length;i++)secondary=Math.max(secondary,positions[i].distanceTo(old[i]))
  old=positions
  if(full)for(const m of meshes){
    const pos=m.geometry.attributes.position,v=V()
    for(let i=0;i<pos.count;i++){
      if(pos.getY(i)>.66&&row.hip[1]>.65)continue
      v.fromBufferAttribute(pos,i)
      m.applyBoneTransform(i,v).applyMatrix4(m.matrixWorld)
      if(v.y<minY){minY=v.y;mesh=m.name+'@'+f}
    }
  }
 }
 for(const track of clip.tracks){
   assert(track.values.every(Number.isFinite))
   if(!track.name.endsWith('.quaternion'))continue
   const q=new T.Quaternion(),p=new T.Quaternion()
   for(let i=0;i<track.times.length;i++){
     q.fromArray(track.values,i*4).normalize()
     const a=q.angleTo(p)*180/Math.PI
     if(i&&a>maxAngle){maxAngle=a;worst=track.name+'@'+i}
     p.copy(q)
   }
 }
 action.stop()
 const record={err,footError,drift,grip,minHead,minTip,maxAngle,worst,tipSpeed,secondary,...(full?{minY,mesh}:{})}
 logs[id]=record
 console.log(id,(drift*1000).toFixed(4),'mm drift',Math.round(err*1e6),'um',Math.round(grip*1000),'mm',minHead.toFixed(3),minTip.toFixed(3),Math.round(maxAngle),worst,secondary.toFixed(3),full?minY.toFixed(4)+' '+mesh:'')
 assert(err<.00001&&footError<.00001&&drift<.002&&minY>-.002&&grip<.005&&minTip>0&&minHead>.165,id)
}
for(const [id,m] of Object.entries(kit)){
 for(const to of Object.keys(kit)){
  const at=gate(id,to)
  if(at>0)for(const d of [-7,-6,-1,0,1,3,4])assert.equal(request(id,to,at+d),d< -6||d>3?null:at+Math.max(0,d))
  if(at===null)assert.equal(request(id,to,0),null)
 }
 if(id==='G'||id==='OUT')continue
 const end=trace[id].at(-1),start=trace.G[0]
 for(const key of ['base','tip','hip'])assert(V(...end[key]).sub(V(m.x,0,m.z)).distanceTo(V(...start[key]))<.0001,id+' exit '+key)
}
assert.equal(request('D1','C1',17,false),null)
for(const [name,ids] of sequences){
 const parts=score(ids)
 const hits=parts.filter(m=>m.hit!==null).map(m=>m.start+m.hit)
 if(name==='Tam liên')assert.deepEqual(hits,[16,37,72])
 for(const hz of [30,60,120]){
  const seen=[]
  for(let f=0;f<parts.at(-1).start+parts.at(-1).end;f+=60/hz)
   for(const h of hits)if(h>f&&h<=f+60/hz)seen.push(h)
  assert.deepEqual(seen,hits)
 }
}
writeFileSync(dir+(full?'audit.json':'quick.json'),JSON.stringify(logs,null,2))
