import * as T from 'three'
import {idleStage} from './idle-stage.mjs'
import {seat} from '../../projects/studio-demo/content/effects/hiyuki-iai/seat.mjs'

export async function performanceStage(options){
  const {head,mixer,scene,face,backdrop}=options
  const stream=(await fetch('/acting.gz')).body.pipeThrough(new DecompressionStream('gzip'))
  const data=await new Response(stream).json()
  const motions=new Map(data.map(({clip,weights})=>{
    const move=T.AnimationClip.parse({...clip,uuid:T.MathUtils.generateUUID()})
    return [clip.name,{action:mixer.clipAction(move),weights}]
  }))
  const support=new T.Group()
  seat(support)
  scene.add(support)
  let current
  const stage=idleStage(options,{
    apply(){}, // The baked clips are already posed by the mixer.
    draw({view,mode,width,floor,f}){
      const wave=current==='wave_goodbye_01',cheer=current==='cheer',dash=current==='evade_side'
      const p=head.getWorldPosition(new T.Vector3())
      const split=Math.round(width*.55)
      const x=dash?.354*T.MathUtils.smoothstep(f,3.4,21.4):0
      const y=wave?.70:cheer?.956:.821
      const distance=wave?4.4:cheer?5.66:4.84
      if(mode==='side'){
        floor.visible=true
        view(0,split,-.59,distance,[x,y,0],1.24)
        view(split,width-split,1.35,distance,[x,y,-.058],1.07)
        return
      }
      floor.visible=false
      const prop=['ready','idle_saya','guard_idle','evade_side','hit_light','victory'].includes(current)
      const reach=wave?T.MathUtils.smootherstep(f,30,73)-T.MathUtils.smootherstep(f,99,145):0
      const range=wave?1.23+.69*reach:prop?2.23:1.27
      const target=wave?[.024+.083*reach,1.074+.047*reach,0]:
        [p.x*(dash?1:.64)+(prop?.039:0),p.y+(prop?-.147:.012),p.z*.66]
      view(0,split,wave?.08:cheer?-.28:prop?.22:-.035,range,target,wave?1.165:target[1]+(prop?.117:.038))
      floor.visible=true
      view(split,width-split,wave?-.19:prop?-.34:.16,distance,[x,y,wave?.135:0],1.17)
    }
  })
  return ({name,k,view='movie'})=>{
    const {action,weights}=motions.get(name)
    if(current!==name){
      mixer.stopAllAction()
      action.reset().setLoop(T.LoopOnce,1).play()
      action.clampWhenFinished=true
      current=name
      support.visible=name==='wave_goodbye_01'
    }
    action.paused=false
    action.time=k/60
    mixer.update(0)
    face.morphTargetInfluences.fill(0)
    for(const [key,values] of Object.entries(weights))
      face.morphTargetInfluences[face.morphTargetDictionary['EA_'+key]]=values[k]
    backdrop.material.uniforms.phase.value=k/60
    return stage.render(k/2,view)
  }
}
