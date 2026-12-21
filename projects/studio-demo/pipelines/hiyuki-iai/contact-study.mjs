// node projects/studio-demo/pipelines/hiyuki-iai/contact-study.mjs work/<new-dir>
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import * as T from 'three'
import {studyInput} from './study-input.mjs'
import {surface,crossings} from '../../../../.agents/skills/aaa-combat-animation/scripts/surface-crossings.mjs'

// Label by total skin weight over the triangle. It is a hint for finding
// the region, not an anatomical claim about the point of intersection.
function label(mesh,face){
  const {skinIndex:index,skinWeight:weight}=mesh.geometry.attributes
  const scores=new Map()
  for(const i of face.ids)for(let j=0;j<4;j++){
    const bone=mesh.skeleton.bones[index.getComponent(i,j)].name
    scores.set(bone,(scores.get(bone)??0)+weight.getComponent(i,j))
  }
  return [...scores].sort((a,b)=>b[1]-a[1])[0][0]
}

export async function contactRig(){
  const {scene,takes,report}=await studyInput()
  scene.updateMatrixWorld(true)
  const meshes={}
  scene.traverse(m=>{
    if(!m.isSkinnedMesh||m.parent.name==='Hair')return
    const key=m.name.startsWith('Spring_')?m.name.slice(7,9):m.name
    const s=meshes[key]=surface(m)
    for(const f of s.faces){
      f.bone=label(m,f)
      f.distal=/^(hair|cape|ribbon)_.*_[2-9]\d*$/.test(f.bone)
    }
  })
  const body=['body_00001001','body_00001001_1','Head']
  const hair=['01','02','03','04'],cloth=['07','08'],ribbon=['05','06']
  const pairs=[]
  for(const src of [...hair,...cloth,...ribbon]){
    const group=hair.includes(src)?'hair':cloth.includes(src)?'cloth':'ribbon'
    for(const dst of body)pairs.push([src,dst,group])
    if(group==='hair')for(const dst of cloth)pairs.push([src,dst,'hairCloth'])
  }
  assert.ok(pairs.every(([a,b])=>meshes[a]&&meshes[b]))
  const mixer=new T.AnimationMixer(scene)
  function start(id){
    mixer.stopAllAction()
    const {clip,weights}=takes.find(t=>(t.id??t.clip.name)===id)
    const head=meshes.Head.mesh
    head.morphTargetInfluences.fill(0)
    const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
    assert.equal(action.getClip(),clip,'Mixer reused a different take')
    action.paused=true
    return f=>{
      action.time=Math.min(clip.duration,f/60)
      mixer.update(0)
      for(const [key,values] of Object.entries(weights??{})){
        const index=head.morphTargetDictionary['EA_'+key]
        if(index===undefined)continue
        const t=Math.min(f,values.length-1),k=Math.floor(t)
        head.morphTargetInfluences[index]=T.MathUtils.lerp(values[k],values[k+1]??values[k],t-k)
      }
      scene.updateMatrixWorld(true)
      for(const s of Object.values(meshes))s.update()
    }
  }
  function scan(visit,eps){
    for(const [src,dst,group] of pairs){
      crossings(meshes[src],meshes[dst],(a,b,h)=>visit({src,dst,group,a,b,...h}),eps)
    }
  }
  return {scene,start,scan,report,meshes,takes,pairs}
}

export async function study(out){
  assert.equal(resolve(out,'..'),resolve('work'))
  mkdirSync(out)
  const {start,scan,report,meshes,takes,pairs}=await contactRig()
  report.meshes=Object.fromEntries(Object.entries(meshes).map(([key,s])=>[key,[s.mesh.name,s.faces.length]]))
  report.pairs=pairs
  report.hz=60
  report.epsilonM=1e-7
  const rest=new Set()
  function measure(bind=false){
    const stats={}
    scan(({src,dst,group,a,b,mm})=>{
      const id=group+'/'+src+'/'+dst+'/'+(a.distal?'free':'root')
      const r=stats[id]??={mm:0,n:0,freshMm:0,byBone:{}}
      const key=group+'/'+src+'/'+a.id
      if(bind)rest.add(key)
      r.mm+=mm
      r.n++
      if(!rest.has(key))r.freshMm+=mm
      r.byBone[b.bone]=(r.byBone[b.bone]??0)+mm
    },report.epsilonM)
    return stats
  }
  report.bind=measure(true)
  for(const t of takes){
    const id=t.id??t.clip.name,pose=start(id)
    const count=Math.round(t.clip.duration*60)
    const rows=report.clips[id]=[]
    for(let f=0;f<=count;f++){
      pose(f)
      rows.push(measure())
    }
    console.log(id,rows.length)
    writeFileSync(join(out,id+'.json'),JSON.stringify(rows))
    report.clips[id]={count}
  }
  writeFileSync(join(out,'contact.json'),JSON.stringify(report,null,2))
}

if(import.meta.main)await study(resolve(process.argv[2]))
